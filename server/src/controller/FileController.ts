import { NextFunction, Request, response, Response } from "express";
import multer, { MulterError } from "multer";
import { prisma } from "../config/db/prisma";
import validators from "../middlewares/validators";
import { matchedData, validationResult } from "express-validator";
import BadRequest400 from "../errors/BadRequest400";
import fs from "node:fs/promises";

const dest = import.meta.dirname.split("/").slice(0, -2).join("/") + "/files/";

/* 
TO - DO

modify endpoints for editing and deleting files
*/

const fivemb = 5 * 1024 * 1024;

const multerUpload = multer({
  limits: {
    fileSize: fivemb,
  },
  fileFilter: (req, file, cb) => {
    const acceptableEXTs = new Set([
      "txt",
      "pdf",
      "jpg",
      "jpeg",
      "png",
      "gif",
      "doc",
      "docx",
      "xls",
      "xlsx",
      "zip",
      "7z",
    ]);
    const ext = file.originalname.split(".").at(-1);
    if (!ext || acceptableEXTs.has(ext)) {
      return cb(null, true);
    }

    return cb(new MulterError("LIMIT_UNEXPECTED_FILE"));
  },
}).single("uploaded-file");

/* 
File is stored as: userId - folderId - fileName . ext

in DB filename is filename . ext

in DB filetype is ext
*/

const upload = [
  multerUpload,
  validators.validateFolderId("folderId"),
  validators.validateFileName("name"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { folderId, name, url } = matchedData(req);

      const folder = await prisma.folder.findFirst({
        where: {
          id: folderId,
        },
      });

      if (!folder)
        return res.status(400).json({
          error: "Folder not found",
        });

      if (folder.userId !== req.user!.id) return res.sendStatus(403);

      if (!req.file)
        return res
          .status(500)
          .json({ errors: "Some unexpected error occured" });

      const ext =
        name && name.includes(".")
          ? name.split(".").at(-1)
          : req.file!.originalname.split(".").at(-1)!;

      const sanitizedName = name
        ? name.includes(".")
          ? name
          : name + "." + ext
        : req.file?.originalname;
      const fileName = req.user!.id + "-" + folderId + "-" + sanitizedName;
      const filePath = dest + fileName;

      await fs.writeFile(filePath, req.file!.buffer);

      await prisma.file.create({
        data: {
          name: sanitizedName,
          url: url ?? "foobar.com",
          folderId,
          userId: req.user!.id,
          fileType: ext,
          size: req.file!.size,
          uploadTime: new Date(),
        },
      });

      return res.sendStatus(201);
    } catch (err) {
      return next(err);
    }
  },
];

const deleteFile = [
  validators.validateFileId("id", "param"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { id } = matchedData(req);

      const file = await prisma.file.findUnique({
        where: { id },
      });

      if (!file)
        return res.status(400).json({
          error: "File not found",
        });

      if (file.userId != req.user!.id) return res.sendStatus(403);

      const fileName = file.userId + "-" + file.folderId + "-" + file.name;
      const filePath = dest + fileName;

      await fs.rm(filePath, { force: true });

      await prisma.file.delete({
        where: { id },
      });

      res.sendStatus(204);
    } catch (err) {
      return next(err);
    }
  },
];

const renameFile = [
  validators.validateFileId("id", "param"),
  validators.validateFileName("name"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        return next(new BadRequest400(result.array()));
      }

      const { id, name } = matchedData(req);

      const file = await prisma.file.findUnique({
        where: { id },
      });

      if (!file)
        return res.status(400).json({
          error: "File not found",
        });

      if (file.userId != req.user!.id) return res.sendStatus(403);

      if (file.name === name) return res.sendStatus(200);

      const ext =
        name && name.includes(".") ? name.split(".").at(-1) : file.fileType;

      const sanitizedName = name
        ? name.includes(".")
          ? name
          : name + "." + ext
        : req.file?.originalname;
      const oldName = req.user!.id + "-" + file.folderId + "-" + file.name;
      const newName = req.user!.id + "-" + file.folderId + "-" + sanitizedName;
      const oldPath = dest + oldName;
      const newPath = dest + newName;

      await fs.rename(oldPath, newPath);

      await prisma.file.update({
        data: { name: sanitizedName, fileType: ext },
        where: { id },
      });

      res.sendStatus(200);
    } catch (err) {
      return next(err);
    }
  },
];

export default {
  upload,
  deleteFile,
  renameFile,
};
