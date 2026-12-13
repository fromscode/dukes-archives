import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { FaFolder } from "react-icons/fa";
import { FaFile } from "react-icons/fa";
import {
  BsFileEarmarkPdf,
  BsFileEarmarkFont,
  BsFileEarmarkImage,
  BsFileEarmarkPlay,
  BsFileEarmarkZip,
  BsFileEarmarkExcel,
  BsFileEarmarkWord,
} from "react-icons/bs";
import { LuFolderPlus } from "react-icons/lu";
import { MdDeleteOutline, MdOutlineUploadFile } from "react-icons/md";
import { AiOutlineLogout } from "react-icons/ai";
import { IoMdArrowBack } from "react-icons/io";
import { FaEdit } from "react-icons/fa";

import Navbar from "./Navbar";
import type { File, Folder } from "./types";

export default function Dashboard() {
  const navigate = useNavigate();
  const backend = import.meta.env.VITE_backend_uri;

  const [currentFolderId, setCurrentFolderId] = useState<string | number>(
    "home",
  );

  const logoutRef = useRef<HTMLDivElement>(null);

  async function handleLogoutClick() {
    try {
      const response = await fetch(backend + "logout", {
        mode: "cors",
        credentials: "include",
      });

      switch (response.status) {
        case 200:
          navigate("/begin");
          break;
        default:
          console.error(await response.json());
      }
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <>
      <Navbar />
      <section className="flex flex-col mx-auto text-zinc-400 text-lg items-center">
        <CurrentFolderContents
          currentFolderId={currentFolderId}
          setCurrentFolderId={setCurrentFolderId}
        />

        <div
          className="fixed bottom-10 left-10 bg-zinc-800 p-3 rounded-full
        cursor-pointer flex gap-2 items-center justify-center hover:bg-zinc-500 hover:text-black"
          onClick={handleLogoutClick}
          onMouseEnter={() => {
            logoutRef.current!.classList.remove("hidden");
          }}
          onMouseLeave={() => {
            logoutRef.current!.classList.add("hidden");
          }}
        >
          <AiOutlineLogout className="font-bold text-xl" />
          <div className="hidden text-base" ref={logoutRef}>
            Logout
          </div>
        </div>
      </section>
    </>
  );
}

interface currentFolderProps {
  currentFolderId: number | string;
  setCurrentFolderId: React.Dispatch<React.SetStateAction<string | number>>;
}

function CurrentFolderContents({
  currentFolderId,
  setCurrentFolderId,
}: currentFolderProps) {
  const backend = import.meta.env.VITE_backend_uri;

  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentFolder, setCurrentFolder] = useState<Folder>();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [parentList, setParentList] = useState<{ name: string; id: number }[]>(
    [],
  );

  const [itemToBeDeleted, setItemToBeDeleted] = useState<File | Folder>();

  const [addFileModalDisplayed, setAddFileModalDisplayed] = useState(false);
  const [addFolderModalDisplayed, setAddFolderModalDisplayed] = useState(false);

  const [choosenFileName, setChoosenFileName] = useState("No file choosen");
  const [folderName, setFolderName] = useState("");

  const addFileRef = useRef<HTMLDivElement>(null);
  const addFolderRef = useRef<HTMLDivElement>(null);

  const folderNameInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const folderNavigationPane = useRef<HTMLDivElement>(null);

  const [
    deleteConfirmationModalDisplayed,
    setDeleteConfirmationModalDisplayed,
  ] = useState(false);

  const [editModalDisplayed, setEditModalDisplayed] = useState(false);
  const [itemToBeEdited, setItemToBeEdited] = useState<File | Folder>();
  const [editItemName, setEditItemName] = useState("");

  const [addFileError, setAddFileError] = useState("");
  const [file, setFile] = useState<globalThis.File | null>(null);

  const [editError, setEditError] = useState("");

  const folderNameRegex = /^[a-zA-Z_0-9]+[a-zA-Z0-9 _-]*$/;
  // eslint-disable-next-line no-useless-escape
  const fileNameRegex = /^[a-zA-Z0-9_]+[a-zA-Z0-9 _\-]*(\.[a-zA-Z0-9]+)*$/;

  async function handleEdit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (itemToBeEdited?.name == editItemName) {
      setEditModalDisplayed(false);
      setItemToBeEdited(undefined);
      setEditItemName("");
      return;
    }
    try {
      const response = await fetch(
        backend +
          (Object.hasOwn(itemToBeEdited!, "url") ? "file/" : "folder/") +
          itemToBeEdited!.id,
        {
          mode: "cors",
          credentials: "include",
          body: JSON.stringify({
            name: editItemName,
          }),
          method: "PUT",
          headers: {
            "Content-type": "application/json",
          },
        },
      );

      switch (response.status) {
        case 400:
          setEditError("Invalid name");
          console.error(await response.json());
          break;
        case 403: {
          setEditError("Unauthorized");
          console.error(await response.json());
          break;
        }
        case 500:
          setEditError("Internal Server Error");
          break;
        case 409:
          setEditError(
            `A ${Object.hasOwn(itemToBeEdited!, "url") ? "file" : "folder"} with that name already exists`,
          );
          break;
        case 200: {
          getData();
          setEditModalDisplayed(false);
          setItemToBeEdited(undefined);
          setEditItemName("");
          setEditError("");
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleAddFile(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return;

    const formData = new FormData();
    formData.append("uploaded-file", file);
    formData.append("name", choosenFileName);
    formData.append("url", "foobar.com"); // TO-DO: fix this
    formData.append("folderId", currentFolder!.id + "");

    try {
      const response = await fetch(backend + "upload", {
        mode: "cors",
        credentials: "include",
        body: formData,
        method: "POST",
      });

      switch (response.status) {
        case 413:
          setAddFileError("File side exceeds 5 mb");
          console.error(response.body);
          break;
        case 400: {
          const err = await response.json();
          setAddFileError(err.errors);
          console.error(err);
          break;
        }
        case 500:
          setAddFileError("Internal Server Error");
          break;
        case 403:
          setAddFileError("Unauthorized");
          console.error(response.body);
          break;
        case 201: {
          setFile(null);
          setChoosenFileName("");
          setAddFileError("");
          await getData();
          setAddFileModalDisplayed(false);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleAddFolder(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const response = await fetch(backend + "create", {
        mode: "cors",
        credentials: "include",
        body: JSON.stringify({
          parentId: currentFolder!.id,
          folderName,
        }),
        method: "POST",
        headers: {
          "Content-type": "application/json",
        },
      });

      switch (response.status) {
        case 201: {
          getData();
          setAddFolderModalDisplayed(false);
          setFolderName("");
          break;
        }
        default: {
          console.error(await response.json());
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  function handleMouseEnter() {
    addFileRef.current!.classList.remove("hidden");
    addFolderRef.current!.classList.remove("hidden");
  }

  function handleMouseLeave() {
    addFileRef.current!.classList.add("hidden");
    addFolderRef.current!.classList.add("hidden");
  }

  async function handleDelete() {
    const url =
      backend +
      (Object.hasOwn(itemToBeDeleted!, "url") ? `file` : `folder`) +
      `/${itemToBeDeleted!.id}`;
    try {
      const response = await fetch(url, {
        mode: "cors",
        credentials: "include",
        method: "DELETE",
      });

      switch (response.status) {
        case 204:
          getData();
          setDeleteConfirmationModalDisplayed(false);
          break;
        default:
          console.error(await response.json());
      }
    } catch (e) {
      console.error(e);
    }
  }

  const getData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        backend +
          (typeof currentFolderId === "string"
            ? "home"
            : `folder/${currentFolderId}`),
        {
          mode: "cors",
          credentials: "include",
        },
      );

      switch (response.status) {
        case 401:
          navigate("/begin");
          break;
        case 200: {
          setLoading(false);
          const jsonResponse = await response.json();
          setCurrentFolder(jsonResponse.currentFolder);
          setFolders(jsonResponse.folders);
          setFiles(jsonResponse.files);
          setParentList(jsonResponse.parentList);
          break;
        }
        default:
          setLoading(false);
          setError(response.status + " error!");
          console.error(response.status);
          break;
      }
    } catch (e) {
      console.error(e);
      setLoading(false);
      setError("Connection error");
    }

    setTimeout(() => {
      folderNavigationPane.current!.scrollBy({
        left: folderNavigationPane.current!.scrollWidth,
      });
    }, 0);
  }, [backend, currentFolderId, navigate]);

  useEffect(() => {
    getData();
  }, [getData]);

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    const timeString = date.toLocaleTimeString();
    const timearr = timeString.split(" ");
    const timeNum = timearr[0].split(":");

    const mmddyy = date.toLocaleDateString().split("/");
    const ddmmyy = [mmddyy[1], mmddyy[0], mmddyy[2]];

    return `${ddmmyy.join("/")} ${timeNum.slice(0, 3).join(":")} ${timearr[1]}`;
  }

  function formatSize(size: number) {
    if (size < 1024) return size.toFixed(2) + " bytes";
    else {
      size /= 1024;
      if (size < 1024) return size.toFixed(2) + " KB";
      else return (size / 1024).toFixed(2) + " MB";
    }
  }

  function getFileIcon(fileType: string) {
    switch (fileType) {
      case "txt":
        return <BsFileEarmarkFont />;
      case "pdf":
        return <BsFileEarmarkPdf className="text-red-600" />;
      case "jpg":
        return <BsFileEarmarkImage className="text-yellow-600" />;
      case "jpeg":
        return <BsFileEarmarkImage className="text-yellow-600" />;
      case "png":
        return <BsFileEarmarkImage className="text-yellow-600" />;
      case "gif":
        return <BsFileEarmarkPlay />;
      case "doc":
        return <BsFileEarmarkWord className="text-blue-600" />;
      case "docx":
        return <BsFileEarmarkWord className="text-blue-600" />;
      case "xls":
        return <BsFileEarmarkExcel className="text-green-600" />;
      case "xlsx":
        return <BsFileEarmarkExcel className="text-green-600" />;
      case "zip":
        return <BsFileEarmarkZip />;
      case "7z":
        return <BsFileEarmarkZip />;
      default:
        return <FaFile />;
    }
  }

  if (loading) return <div className="flex justify-center">Loading...</div>;

  if (error) return <div className="flex justify-center">{error}</div>;

  return (
    <div className="w-2xl">
      <div
        className="bg-zinc-900 w-full px-7 py-1 mb-5 text-base flex overflow-x-auto gap-1 scrollbar-thumb-zinc-700"
        ref={folderNavigationPane}
      >
        {parentList.map((parent) => (
          <div className="flex gap-1" key={parent.id}>
            <span
              className="underline underline-offset-2 cursor-pointer hover:no-underline"
              onClick={() => {
                setCurrentFolderId(parent.id);
              }}
            >
              {parent.name}
            </span>
            <span>/</span>
          </div>
        ))}
        <div>
          <span>{currentFolder?.name}</span>
        </div>
      </div>
      <table className="w-full text-left border-spacing-y-2 border-separate table-fixed">
        <thead>
          <tr className=" text-zinc-400 text-base">
            <th className="w-3">
              <div
                className={
                  currentFolder?.parentId
                    ? "hover:text-zinc-700 cursor-pointer "
                    : "text-zinc-950"
                }
                onClick={() => {
                  setCurrentFolderId(currentFolder!.parentId!);
                }}
              >
                <IoMdArrowBack className="text-xl" />
              </div>
            </th>
            <th className="w-30 font-medium border-r-2 border-zinc-700">
              Name
            </th>
            <th className="w-20 font-medium border-r-2 border-zinc-700 pl-2">
              Date Modified
            </th>
            <th className="w-10 font-medium border-r-2 border-zinc-700 pl-2">
              Size
            </th>
            <th className="w-7 font-medium text-right pl-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {folders.map((folder) => (
            <tr key={folder.id} className=" hover:bg-zinc-800/40">
              <td className="w-6">
                <FaFolder className="text-blue-800" />
              </td>
              <td className="">
                <span
                  className="cursor-pointer font-light hover:font-medium w-full block truncate"
                  onClick={() => setCurrentFolderId(folder.id)}
                >
                  {folder.name}
                </span>
              </td>
              <td className="font-light pl-2">
                {formatDate(folder.last_modified)}
              </td>
              <td className=" pl-2"></td>
              <td className=" pl-2">
                <div className="flex items-center justify-end gap-2">
                  <FaEdit
                    className="text-base cursor-pointer text-zinc-400 hover:text-zinc-300"
                    onClick={() => {
                      setEditModalDisplayed(true);
                      setItemToBeEdited(folder);
                    }}
                  />
                  <MdDeleteOutline
                    className="text-red-500 hover:text-red-700 cursor-pointer"
                    onClick={() => {
                      setDeleteConfirmationModalDisplayed(true);
                      setItemToBeDeleted(folder);
                    }}
                  />
                </div>
              </td>
            </tr>
          ))}

          {files.map((file) => (
            <tr key={file.id} className=" hover:bg-zinc-800/40">
              <td className="w-6">{getFileIcon(file.fileType)}</td>
              <td className="overflow-hidden">
                <a
                  className="cursor-pointer font-light hover:font-medium w-full block truncate"
                  href={backend + "download/" + file.id}
                  download
                >
                  {file.name}
                </a>
              </td>
              <td className="font-light pl-2">{formatDate(file.uploadTime)}</td>
              <td className="font-light text-right pl-2">
                {formatSize(file.size)}
              </td>
              <td className=" pl-2">
                <div className="flex items-center justify-end gap-2">
                  <FaEdit
                    className="text-base cursor-pointer text-zinc-400 hover:text-zinc-300"
                    onClick={() => {
                      setEditModalDisplayed(true);
                      setItemToBeEdited(file);
                    }}
                  />
                  <MdDeleteOutline
                    className="text-red-500 hover:text-red-700 cursor-pointer"
                    onClick={() => {
                      setDeleteConfirmationModalDisplayed(true);
                      setItemToBeDeleted(file);
                    }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className="fixed bottom-10 right-10 text-2xl flex flex-col gap-4"
        onMouseEnter={() => handleMouseEnter()}
        onMouseLeave={() => handleMouseLeave()}
      >
        <div
          className="bg-blue-800 rounded-full flex gap-2 items-center justify-center p-3 hover:cursor-pointer text-zinc-950 hover:text-zinc-50"
          onClick={() => {
            setAddFileModalDisplayed(true);
          }}
        >
          <MdOutlineUploadFile className="font-bold" />
          <div className="hidden text-base" ref={addFileRef}>
            Upload File
          </div>
        </div>
        <div
          className="bg-blue-800 rounded-full flex gap-2 items-center justify-center p-3 hover:cursor-pointer text-zinc-950 hover:text-zinc-50 "
          onClick={() => {
            setAddFolderModalDisplayed(true);
            setTimeout(() => {
              folderNameInputRef.current!.focus();
            }, 0);
          }}
        >
          <LuFolderPlus />
          <div className="hidden text-base" ref={addFolderRef}>
            Create Folder
          </div>
        </div>
      </div>

      {deleteConfirmationModalDisplayed && (
        <section className="h-screen w-screen absolute left-0 top-0 bg-zinc-800/80 flex flex-col items-center justify-center text-white font-light tracking-tight pb-40">
          <button
            className="absolute top-5 right-5 bg-zinc-900 rounded-full px-3 py-1 text-xl hover:opacity-80 cursor-pointer"
            onClick={() => setDeleteConfirmationModalDisplayed(false)}
          >
            X
          </button>
          <div className="bg-zinc-900 border border-zinc-400 p-3 w-lg">
            <h3 className="text-xl mb-10 text-center flex gap-1 items-center justify-center">
              Delete
              <div className="max-w-sm truncate">{itemToBeDeleted!.name}</div>?
            </h3>
            <div className="flex gap-2">
              <button
                className="bg-red-700 rounded-full cursor-pointer flex items-center justify-center px-4 py-1 hover:opacity-80 mr-auto"
                onClick={() => handleDelete()}
              >
                Delete
              </button>
              <button
                className="bg-zinc-800 rounded-full cursor-pointer flex items-center justify-center px-4 py-1 hover:opacity-80"
                onClick={() => setDeleteConfirmationModalDisplayed(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </section>
      )}

      {addFileModalDisplayed && (
        <section className="h-screen w-screen absolute left-0 top-0 bg-zinc-800/80 flex flex-col items-center justify-center text-white font-light tracking-tight pb-40">
          <button
            className="absolute top-5 right-5 bg-zinc-900 rounded-full px-3 py-1 text-xl hover:opacity-80 cursor-pointer"
            onClick={() => setAddFileModalDisplayed(false)}
          >
            X
          </button>
          {addFileError && (
            <div className="text-red-700 font-normal">{addFileError}</div>
          )}
          <div className="bg-zinc-900 border border-zinc-400 p-3 max-w-lg">
            <h3 className="text-xl mb-10 text-center">Upload File</h3>
            <form className="text-base" onSubmit={(e) => handleAddFile(e)}>
              <div className="flex mb-5 gap-2">
                <label
                  htmlFor="file"
                  className="flex items-center justify-center border p-1 cursor-pointer hover:bg-zinc-700 min-w-24"
                >
                  Choose File
                </label>
                <input
                  className="hidden"
                  type="file"
                  name="file"
                  id="file"
                  onChange={(e) => {
                    setFile(e.target.files!.item(0));
                    setChoosenFileName(e.target.files!.item(0)!.name);
                  }}
                />
                <input
                  type="text"
                  name="name"
                  className={
                    "pl-1 overflow-hidden text-nowrap flex items-center flex-1 " +
                    (choosenFileName === "No file choosen" ? "" : "border")
                  }
                  value={choosenFileName}
                  onChange={(e) => setChoosenFileName(e.target.value)}
                  pattern={fileNameRegex.source}
                />
              </div>
              <div className="flex flex-col mb-5 items-center justify-center mt-10">
                <button
                  type="submit"
                  className="bg-blue-800 text-white cursor-pointer px-5 py-2 rounded-full text-lg hover:bg-blue-700"
                >
                  Upload
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {addFolderModalDisplayed && (
        <section className="h-screen w-screen absolute left-0 top-0 bg-zinc-800/80 flex flex-col items-center justify-center text-white font-light tracking-tight pb-40">
          <button
            className="absolute top-5 right-5 bg-zinc-900 rounded-full px-3 py-1 text-xl hover:opacity-80 cursor-pointer"
            onClick={() => setAddFolderModalDisplayed(false)}
          >
            X
          </button>
          <div className="bg-zinc-900 border border-zinc-400 p-3">
            <h3 className="text-xl mb-10 text-center">Add Folder</h3>
            <form className="text-base" onSubmit={handleAddFolder}>
              <div className="flex flex-col mb-5">
                <label htmlFor="name">Name</label>
                <input
                  className="border border-zinc-400 min-w-sm px-2 py-1 text-zinc-400"
                  type="text"
                  name="name"
                  id="name"
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  pattern={folderNameRegex.source}
                  ref={folderNameInputRef}
                  required
                />
              </div>
              <div className="flex flex-col mb-5 items-center justify-center mt-10">
                <button
                  type="submit"
                  className="bg-blue-800 text-white cursor-pointer px-5 py-2 rounded-full text-lg hover:bg-blue-700"
                >
                  Add Folder
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {editModalDisplayed && (
        <section className="h-screen w-screen absolute left-0 top-0 bg-zinc-800/80 flex flex-col items-center justify-center text-white font-light tracking-tight pb-40">
          <button
            className="absolute top-5 right-5 bg-zinc-900 rounded-full px-3 py-1 text-xl hover:opacity-80 cursor-pointer"
            onClick={() => {
              setEditModalDisplayed(false);
              setEditError("");
            }}
          >
            X
          </button>
          {editError && (
            <div className="text-red-700 font-normal">{editError}</div>
          )}
          <div className="bg-zinc-900 border border-zinc-400 p-3">
            <h3 className="text-xl mb-10 text-center">
              Edit {Object.hasOwn(itemToBeEdited!, "url") ? "File" : "Folder"}
            </h3>
            <form className="text-base" onSubmit={(e) => handleEdit(e)}>
              <div className="flex flex-col mb-5">
                <label htmlFor="name">New Name</label>
                <input
                  className="border border-zinc-400 min-w-sm px-2 py-1 text-zinc-400"
                  type="text"
                  name="name"
                  id="name"
                  placeholder={itemToBeEdited?.name as string}
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  ref={fileInputRef}
                  pattern={
                    Object.hasOwn(itemToBeEdited!, "url")
                      ? fileNameRegex.source
                      : folderNameRegex.source
                  }
                  required
                />
              </div>
              <div className="flex flex-col mb-5 items-center justify-center mt-10">
                <button
                  type="submit"
                  className="bg-blue-800 text-white cursor-pointer px-5 py-2 rounded-full text-lg hover:bg-blue-700"
                >
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
