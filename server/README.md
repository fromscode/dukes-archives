## Endpoints
(These might change as the project develops)

- POST /login 
    returns:
        1. 400 Bad Request (validation error)
        2. 401 if invalid username or password
        3. 200 otherwise in case of successfull login
- POST /register
    returns:
        1. 400 Bad Request (validation error)
        2. 409 Conflict (if username or email already exists)
        3. 201 Created (otherwise if successfull registration)
- GET /logout 
    returns:
        1. 401 if unauthenticated or cookie is corrupted
        2. 200 if logout is successfull (it will clear the cookie from the frontend as well)
- PUT /edit -> edit profile details
- GET /home 
    returns:
        1. 401: Unauthenticated request
        2. 200: {
            currentFolder:,
            folders:
            files,
        }
- POST /create -> create folder, returns (400, 403, 201, 500)
- PUT /update -> update folder name, returns (400, 403, 409, 200, 500)
- DELETE /delete -> Delete folder (cascade delete all its contents as well)


- POST /upload -> Upload file in current folder
    input:
        name: name of the file (string, optional)
        url: url of the file
        folderId: folder id where the file will be stored
        uploaded-file: the actual file
    returns:
        1. 413 if file size exceeds specified size (for now 5 mb)
        2. 400 if unsupported file type is uploaded or folderName or name is invalid
        3. 500 if some server error occurs
        4. 201 if file is succesfully uploaded
        5. 403 if unauthorized

- DELETE /file/:id -> 
    param:
        id: file Id to delete
    returns:
        1. 400: for invalid id
        2. 500: if some server error
        3. 403 if unauthorized
        4. 204 if file is deleted


- PUT /file/:id -> rename file
    input:
        name: new name of the file
    param:
        id: file Id to rename
    returns:
        400: invalid request
        403: unauthorized user
        500: server error
        200: file renamed
        409: if a file with that name already exists

- GET /download/:id -> download a file
    param: 
        id: file Id to download
    returns:
        400: invalid Id
        500: server error
        403: unauthorized
        200: the file gets downloaded

- GET /folder/folderId -> Get the contents of a particular folder [need to see how to send a folder and its parents in a single response]


## Current proposed db structure:

- USER (username, email, password)

- Folders (name, parent, user):
    parent is the parent folder,
    user is the foreign key linking a folder to its creator (All folders created by all users will be stored in a single table)
    a folder with no parent is the directory of a user

- Files (name, url, folder, user):
    folder is a foreign key linking a file to its parent folder
    user is a foreign key linking a file to the user who created it. (All file urls will be stored inside a single table)