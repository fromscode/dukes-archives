export type Folder = {
  id: number;
  name: number;
  userId: number;
  parentId: number | null;
  last_modified: string;
};

export type File = {
  id: number;
  name: string;
  url: string;
  folderId: number;
  userId: number;
  uploadTime: string;
  size: number;
  fileType: string;
};
