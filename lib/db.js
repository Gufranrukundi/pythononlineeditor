// // db.js

// IndexedDB Manager for File System
class FileSystemDB {
  constructor() {
    this.dbName = "OnlineCodesDB";
    this.version = 1;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        //editor config settings
        if (!db.objectStoreNames.contains("config")) {
          const configStore = db.createObjectStore("config", { keyPath: "id" });
          configStore.createIndex("id", "id", { unique: true });
        }

        // Create files store
        if (!db.objectStoreNames.contains("files")) {
          const fileStore = db.createObjectStore("files", {
            keyPath: "id",
            autoIncrement: true,
          });
          fileStore.createIndex("path", "path", { unique: true });
          fileStore.createIndex("folderId", "folderId", { unique: false });
          fileStore.createIndex("type", "type", { unique: false });
        }

        // Create folders store
        if (!db.objectStoreNames.contains("folders")) {
          const folderStore = db.createObjectStore("folders", {
            keyPath: "id",
            autoIncrement: true,
          });
          folderStore.createIndex("path", "path", { unique: true });
          folderStore.createIndex("parentId", "parentId", { unique: false });
        }
      };
    });
  }

  async setTheme(theme = "light") {
    this.db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["config"], "readwrite");
      const store = transaction.objectStore("config");
      const request = store.put({ id: "theme", theme: theme });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getTheme() {
    this.db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["config"], "readonly");
      const store = transaction.objectStore("config");
      const index = store.index("id");
      const request = index.get("theme");
      request.onsuccess = (e) => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Folder operations
  async createFolder(name, parentId = null) {
    this.db = await this.init();
    // console.log("parentIddb", parentId);
    const parentPath = parentId !== null ? await this.getFolderPath(parentId) : null;
    const path = parentPath !== null ? `${parentPath.path}/${name}` : name;
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readwrite");
      const store = transaction.objectStore("folders");
      const folder = {
        name,
        parentId,
        path,
        createdAt: new Date().toISOString(),
        expanded: false,
      };
      const request = store.add(folder);
      
      request.onsuccess = () => {resolve(request.result);};
      request.onerror = () => reject(request.error);
    });
  }

  async getFolderPath(folderId) {
    this.db = await this.init();
    folderId = Number(folderId);
    if(isNaN(folderId) || folderId === undefined) {
      folderId = null;
    }
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readonly");
      const store = transaction.objectStore("folders");
      const request = store.get(folderId);

      request.onsuccess = (e) => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllFolders() {
    this.db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readonly");
      const store = transaction.objectStore("folders");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async updateFolder(id, updates) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readwrite");
      const store = transaction.objectStore("folders");
      const getRequest = store.get(id);
      getRequest.onsuccess = () => {
        const folder = getRequest.result;
        Object.assign(folder, updates);
        const updateRequest = store.put(folder);
        updateRequest.onsuccess = () => resolve(updateRequest.result);
        updateRequest.onerror = () => reject(updateRequest.error);
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async deleteFolder(id) {
    this.db = await this.init();
    id = Number(id);
    // Delete all files in folder
    const files = await this.getFilesByFolder(id);
    // console.log(files);
    for (const file of files) {
      await this.deleteFile(file.id);
    }

    // Delete all subfolders
    const subfolders = await this.getSubfolders(id);

    for (const folder of subfolders) {
      await this.deleteFolder(folder.id);
    }

    // Delete the folder itself

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readwrite");
      const store = transaction.objectStore("folders");
      const request = store.delete(id);
      request.onsuccess = () => {
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getSubfolders(parentId) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readonly");
      const store = transaction.objectStore("folders");
      const index = store.index("parentId");
      const request = index.getAll(parentId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // File operations
  async createFile(name, content = "", folderId = null) {
    this.db = await this.init();

    const folderPath = folderId ? await this.getFolderPath(folderId) : "";
    const path = folderPath ? `${folderPath.path}/${name}` : name;
    if(!name.endsWith(".py")) {
      return "extension error";
    }
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readwrite");
      const store = transaction.objectStore("files");

      const file = {
        name,
        content,
        folderId,
        path,
        type: this.getFileType(name),
        createdAt: new Date().toISOString(),
        modifiedAt: new Date().toISOString(),
      };
      const request = store.add(file);
      request.onsuccess = () => { 
        resolve(request.result)
       };
      request.onerror = () => reject(request.error);
    });
  }

  async getFile(id) {
    this.db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readonly");
      const store = transaction.objectStore("files");
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllFiles() {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readonly");
      const store = transaction.objectStore("files");
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getFilesByFolder(folderId) {
    this.db = await this.init();
    folderId = Number(folderId);
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readonly");
      const store = transaction.objectStore("files");
      const index = store.index("folderId");
      const request =
        folderId === null ? store.getAll() : index.getAll(folderId);
      request.onsuccess = () => {
        const results = request.result;
        resolve(
          folderId === null ? results.filter((f) => !f.folderId) : results
        );
      };
      request.onerror = () => reject(request.error);
    });
  }

  async updateFile(id, updates) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readwrite");
      const store = transaction.objectStore("files");
      const getRequest = store.get(id);
      getRequest.onsuccess = () => {
        const file = getRequest.result;
        Object.assign(file, updates, { modifiedAt: new Date().toISOString() });
        const updateRequest = store.put(file);
        updateRequest.onsuccess = () => {
          resolve(updateRequest.result);
        }
        updateRequest.onerror = () => reject(updateRequest.error);
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  async deleteFile(id) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["files"], "readwrite");
      const store = transaction.objectStore("files");
      const request = store.delete(id);
      request.onsuccess = () => {
        resolve()
      };
      request.onerror = () => reject(request.error);
    });
  }

  async renameFile(id, newName) {
    await this.init();
    const file = await this.getFile(id);
    const oldPath = file.path;
    if (file) {
      const folderPath = file.folderId
        ? await this.getFolderPath(file.folderId)
        : "";
      const newPath = folderPath ? `${folderPath.path}/${newName}` : newName;
      await this.updateFile(id, {
        name: newName,
        path: newPath,
        type: this.getFileType(newName),
      });
      return {oldPath, newPath}
    }
  }
  async getFileByPath(path) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
        const tx = this.db.transaction(["files"], "readonly");
        const store = tx.objectStore("files");
        const req = store.openCursor();

        req.onsuccess = (e) => {
            const cursor = e.target.result;
            if (!cursor) {
                resolve(null);
                return;
            }
            if (cursor.value.path === path) {
                resolve(cursor.value);
                return;
            }
            cursor.continue();
        };

        req.onerror = reject;
    });
  }

  async renameFolder(id, newName) {
    await this.init();
    const folder = await this.getFolder(id);
    const oldPath = folder.path;
    if (folder) {
      const parentPath = folder.parentId
        ? await this.getFolderPath(folder.parentId)
        : "";
      const newPath = parentPath ? `${parentPath.path}/${newName}` : newName;
      await this.updateFolder(id, { name: newName, path: newPath });

      // Update all child paths
      await this.updateChildPaths(id);
      return {oldPath, newPath}
    }
  }

  async getFolder(id) {
    this.db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(["folders"], "readonly");
      const store = transaction.objectStore("folders");
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async updateChildPaths(folderId) {
    await this.init();
    folderId = Number(folderId);
    // Update subfolders
    const subfolders = await this.getSubfolders(folderId);
    for (const subfolder of subfolders) {
      const parentPath = await this.getFolderPath(folderId);
      const newPath = `${parentPath.path}/${subfolder.name}`;
      await this.updateFolder(subfolder.id, { path: newPath });
      await this.updateChildPaths(subfolder.id);
    }

    // Update files
    const files = await this.getFilesByFolder(folderId);
    for (const file of files) {
      const folderPath = await this.getFolderPath(folderId);
      const newPath = `${folderPath.path}/${file.name}`;
      await this.updateFile(file.id, { path: newPath });
    }
  }

  getFileType(filename) {
    const ext = filename.split(".").pop().toLowerCase();
    const types = {
      py: "python",
      js: "javascript",
      // 'jsx': 'javascript',
      // 'ts': 'typescript',
      // 'tsx': 'typescript',
      // 'json': 'json',
      // 'html': 'html',
      // 'css': 'css',
      // 'md': 'markdown',
      // 'txt': 'plaintext'
    };
    return types[ext] || "plaintext";
  }

  // Migration from localStorage
  async migrateFromLocalStorage() {
    const oldFiles = JSON.parse(localStorage.getItem("workspaceFiles") || "{}");

    for (const [filename, content] of Object.entries(oldFiles)) {
      try {
        await this.createFile(filename, content, null);
      } catch (error) {
        console.error(`Failed to migrate ${filename}:`, error);
      }
    }

    // Clear localStorage after migration
    localStorage.removeItem("workspaceFiles");
  }
}

// Create global instance
const fileSystemDB = new FileSystemDB();
fileSystemDB
  .init()
  .then(() => {
    console.log("init success");
  })
  .catch((e) => {
    console.log(e);
  });

export default fileSystemDB;
