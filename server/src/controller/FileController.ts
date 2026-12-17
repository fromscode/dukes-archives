import { NextFunction, Request, Response } from "express";
import multer, { MulterError } from "multer";
import { prisma } from "../config/db/prisma";
import validators from "../middlewares/validators";
import { matchedData, validationResult } from "express-validator";
import BadRequest400 from "../errors/BadRequest400";
import fs from "node:fs/promises";
import supabase from "../config/supabase";

const dest = import.meta.dirname.split("/").slice(0, -2).join("/") + "/files/";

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
  validators.validateFileNameOptional("name"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        console.log(req.body);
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

      const namearr = name ? name.split(".") : [];
      const fnarr = req.file.originalname.split(".");

      let ext: string;

      if (namearr.length > 1) ext = namearr.at(-1);
      else ext = fnarr.at(-1)!;

      let sanitizedName: string;
      if (namearr.length) {
        if (namearr.length > 1) {
          // name has extension
          sanitizedName = namearr.slice(0, -1).join(".");
        } else sanitizedName = name; // name has no extension
      } else {
        // no name provided
        sanitizedName = fnarr.slice(0, -1).join(".");
      }

      let sanitizedNameWithExt = sanitizedName + "." + ext;

      let fileName = req.user!.id + "-" + folderId + "-" + sanitizedNameWithExt;
      let filePath = dest + fileName;

      // this try catch block is to prevent duplicate names

      try {
        let idx = 2;
        while (await prisma.file.findFirst({
          where: {
            AND: [
              { name: sanitizedNameWithExt }, { folderId }, { userId: req.user!.id }
            ]
          }
        })) {
          sanitizedNameWithExt = sanitizedName + "-" + idx++ + "." + ext;
          fileName = req.user!.id + "-" + folderId + "-" + sanitizedNameWithExt;
          filePath = dest + fileName;
        }
      } catch (err: any) {
        return next(err);
      }

      let contentEncoding: string;

      /* 
      to-do: fix this, the server shows a  Invalid Parameter contentEncoding error, figure it out
      */

      switch (ext) {
        case "txt": contentEncoding = 'text/plain'; break;
        case "pdf": contentEncoding = 'application/pdf'; break;
        case "pdf": contentEncoding = 'application/pdf'; break;
        case "jpg":
        case "jpeg": contentEncoding = "image/jpeg"; break;
        case "png": contentEncoding = "image/png"; break;
        case "gif": contentEncoding = "image/gif"; break;
        case "doc": contentEncoding = "application/msword"; break;
        case ".docx": contentEncoding = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"; break;
        case ".xls": contentEncoding = 'application/vnd.ms-excel'; break;
        case '.xlsx': contentEncoding = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        case '.zip': contentEncoding = 'application/zip'; break;
        case '.7z': contentEncoding = 'application/x-7z-compressed'; break;
        default: contentEncoding = 'unknown'
      }

      const { data, error } = await supabase.storage
        .from("all")
        .upload(fileName, req.file!.buffer, {
          contentEncoding
        });

      if (error) {
        return next(error);
      }

      await prisma.file.create({
        data: {
          name: sanitizedNameWithExt,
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

      const { data, error } = await supabase.storage
        .from("all")
        .remove([fileName]);

      if (error) return next(error);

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

      const namearr = name.split(".");
      let ext: string;

      if (namearr.length > 1) ext = namearr.at(-1);
      else ext = file.fileType;

      let sanitizedName: string;

      if (namearr.length > 1) {
        // name has extension
        sanitizedName = namearr.slice(0, -1).join(".");
      } else sanitizedName = name; // name has no extension

      let sanitizedNameWithExt = sanitizedName + "." + ext;

      if (file.name === sanitizedNameWithExt) return res.sendStatus(200);

      const oldName = req.user!.id + "-" + file.folderId + "-" + file.name;
      const oldPath = dest + oldName;

      let newName =
        req.user!.id + "-" + file.folderId + "-" + sanitizedNameWithExt;
      let newPath = dest + newName;

      // this try catch block is to prevent duplicate names
      if (await prisma.file.findFirst({
        where: {
          AND: [
            { name: sanitizedNameWithExt }, { folderId: file.folderId }, { userId: req.user!.id }
          ]
        }
      })) return res.sendStatus(409);

      // if exentension is changed, we have to delete the old file and insert a new one:

      /* 
      to - do complete this
      if (ext !== file.fileType) {
        const {data, error} = await supabase.storage.from("all").remove([oldName]);

        if (error) return next(error);

        const {d, e} = await supabase.storage.from("all").upload(newName, )
      } */

      const { data, error } = await supabase.storage.from("all").move(oldName, newName);
      if (error) {
        return next(error);
      }

      await prisma.file.update({
        data: { name: sanitizedNameWithExt, fileType: ext },
        where: { id },
      });

      res.sendStatus(200);
    } catch (err) {
      return next(err);
    }
  },
];

const download = [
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

      const { data } = supabase.storage.from("all").getPublicUrl(fileName);

      res.redirect(data.publicUrl + `?download=${file.name}`);
    } catch (err) {
      return next(err);
    }
  },
];

/* 
TO-DO:
Make security robust

set encoding types for each file

Find a way to serve downloads without exposing the redirect url to the frontent (here we are redirecting the request, find a way to not do so)

Modify file schema to now that files are stored in supabase
*/

export default {
  upload,
  deleteFile,
  renameFile,
  download,
};
