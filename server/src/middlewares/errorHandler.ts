import type { NextFunction, Request, Response } from "express";
import type { HTTPError } from "../types.js";
import multer from "multer";
import { StorageError } from "@supabase/storage-js";

export default function (
  err: HTTPError,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  console.error(err);
  if (err instanceof multer.MulterError) {
    if (err.code == "LIMIT_FILE_SIZE") {
      return res.sendStatus(413);
    } else if (err.code == "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({
        errors: "Unsupported File Type",
      });
    } else {
      return res.sendStatus(500);
    }
  }
  if (err instanceof StorageError) {
    return res.sendStatus(500);
  }
  if (err.status && err.status == 400) {
    return res.status(400).json({
      errors: err.errors!,
    });
  } else return res.sendStatus(err.status || 500);
}
