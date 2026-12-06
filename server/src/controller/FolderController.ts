import { NextFunction, Request, Response } from "express";
import { prisma } from "../config/db/prisma";
import validators from "../middlewares/validators";
import { matchedData, validationResult } from "express-validator";
import BadRequest400 from "../errors/BadRequest400";
import { Folder } from "../generated/prisma/client";

const home = [
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const currentFolder = await prisma.folder.findFirst({
        where: {
          userId: req.user!.id,
          parentId: null,
        },
      });

      const folders = await prisma.folder.findMany({
        where: {
          userId: req.user!.id,
          parentId: currentFolder!.id,
        },
      });

      const files = await prisma.file.findMany({
        where: {
          user: req.user,
          folderId: currentFolder!.id,
        },
      });

      res.json({
        parentList: [],
        currentFolder,
        folders,
        files,
      });
    } catch (err) {
      return next(err);
    }
  },
];

const create = [
  validators.validateFolderId("parentId"),
  validators.validateFolderName("folderName"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { folderName, parentId } = matchedData(req);

      const parent = await prisma.folder.findUnique({
        where: {
          id: parentId,
        },
      });

      if (!parent) {
        return res.status(400).json({
          error: "Parent folder not found",
        });
      }

      if (parent.userId !== req.user!.id) return res.sendStatus(403);

      let folderNameToBeSaved = folderName;
      let idx = 2;

      while (
        await prisma.folder.findFirst({
          where: {
            name: folderNameToBeSaved,
          },
        })
      ) {
        folderNameToBeSaved = folderName + "-" + idx++;
      }

      await prisma.folder.create({
        data: {
          name: folderNameToBeSaved,
          parentId: parentId,
          userId: req.user!.id,
        },
      });

      res.sendStatus(201);
    } catch (err) {
      return next(err);
    }
  },
];

const getFolder = [
  validators.validateFolderId("id", "param"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { id } = matchedData(req);

      const currentFolder = await prisma.folder.findUnique({
        where: {
          id,
        },
      });

      if (!currentFolder)
        return res.status(400).json({
          error: "folder not found",
        });

      if (currentFolder.userId !== req.user!.id) {
        return res.sendStatus(403);
      }

      const parentList = await getParentList(currentFolder);

      const folders = await prisma.folder.findMany({
        where: {
          parentId: id,
        },
      });

      const files = await prisma.file.findMany({
        where: {
          folderId: id,
        },
      });

      res.json({
        parentList,
        currentFolder,
        folders,
        files,
      });
    } catch (err) {
      return next(err);
    }
  },
];

const deleteFolder = [
  validators.validateFolderId("id", "param"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { id } = matchedData(req);

      const currentFolder = await prisma.folder.findUnique({
        where: {
          id,
        },
      });

      if (!currentFolder)
        return res.status(400).json({
          error: "folder not found",
        });

      if (currentFolder.userId !== req.user!.id) {
        res.sendStatus(403);
      }

      if (!currentFolder.parentId) {
        return res.status(400).json({
          error: "Can not delete home folder",
        });
      }

      await prisma.folder.delete({
        where: {
          id,
        },
      });

      res.sendStatus(204);
    } catch (err) {
      return next(err);
    }
  },
];

const renameFolder = [
  validators.validateFolderId("id", "param"),
  validators.validateFolderName("name"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { id, name } = matchedData(req);

      const currentFolder = await prisma.folder.findUnique({
        where: {
          id,
        },
      });

      if (!currentFolder)
        return res.status(400).json({
          error: "folder not found",
        });

      if (currentFolder.userId !== req.user!.id) {
        res.sendStatus(403);
      }

      if (
        await prisma.folder.findFirst({
          where: { AND: [{ name }], NOT: { id } },
        })
      ) {
        return res.sendStatus(409);
      }

      await prisma.folder.update({
        data: {
          name,
        },
        where: { id },
      });

      res.sendStatus(200);
    } catch (err) {
      return next(err);
    }
  },
];

async function getParentList(folder: Folder) {
  const parentList = [];

  let curr = folder;
  while (curr.parentId) {
    curr = (await prisma.folder.findFirst({
      where: { id: curr.parentId },
    }))!;
    parentList.push({
      id: curr.id,
      name: curr.name,
    });
  }

  return parentList.reverse();
}

export default {
  home,
  create,
  getFolder,
  deleteFolder,
  renameFolder,
};
