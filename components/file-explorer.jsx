'use client';

import { useState, useEffect, useCallback } from 'react';
import fileSystemDB from '@/lib/db';
import FileTree from '@/components/FileTree';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useTabsStore } from '@/lib/useTabsStore'; // Import Zustand store


export default function FileExplorer() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);
  
  // Use Zustand's openTab instead of old openFile
  const openTab = useTabsStore(state => state.openTab);

  // Convert flat DB structure to nested tree
  const buildTree = useCallback(async () => {
    const folders = await fileSystemDB.getAllFolders();
    const files = await fileSystemDB.getAllFiles();
    
    const folderMap = new Map();
    folders.forEach(folder => {
      folderMap.set(folder.id, { ...folder, type: 'folder', children: [] });
    });

    files.forEach(file => {
      const fileNode = { ...file, type: 'file' };
      if (file.folderId && folderMap.has(file.folderId)) {
        folderMap.get(file.folderId).children.push(fileNode);
      } else if (!file.folderId) {
        folderMap.set(`file-${file.id}`, fileNode);
      }
    });

    const rootFolders = [];
    folderMap.forEach(folder => {
      if (folder.parentId === null) {
        rootFolders.push(folder);
      } else if (folderMap.has(folder.parentId)) {
        folderMap.get(folder.parentId).children.push(folder);
      }
    });

    folderMap.forEach((node, key) => {
      if (typeof key === 'string' && key.startsWith('file-')) {
        rootFolders.push(node);
      }
    });

    return rootFolders;
  }, []);

  const loadTree = useCallback(async () => {
    const tree = await buildTree();
    setData(tree);
    setLoading(false);
  }, [buildTree]);

  useEffect(() => {
    loadTree();
    const handleChange = () => loadTree();
    window.addEventListener('file-system-change', handleChange);
    return () => window.removeEventListener('file-system-change', handleChange);
  }, [loadTree]);

  // Updated handler to use Zustand tabs
  const handleNodeSelect = async (node) => {
    setSelectedNode(node);
    if (node.type === 'file') {
      const file = await fileSystemDB.getFile(node.id);
      openTab({
        id: `file-${node.id}`, // Create unique tab ID
        name: node.name,
        content: file?.content || '',
        fileId: node.id,
        isLocal: false,
        filePath: file?.path || node.path,
      });
    }
  };

  const handleNodeCreate = async (parentId, name, type) => {
    if (type === 'file') {
      await fileSystemDB.createFile(name, '', parentId);
    } else {
      await fileSystemDB.createFolder(name, parentId);
    }
    window.dispatchEvent(new Event('file-system-change'));
  };

  const handleNodeRename = async (nodeId, newName) => {
    const node = data.find(n => n.id === nodeId) || 
                 data.flatMap(d => d.children || []).find(n => n.id === nodeId);
    
    if (!node) return;
    
    if (node.type === 'file') {
      await fileSystemDB.renameFile(nodeId, newName);
    } else {
      await fileSystemDB.renameFolder(nodeId, newName);
    }
    window.dispatchEvent(new Event('file-system-change'));
  };

  const handleNodeDelete = async (nodeId) => {
    const node = data.find(n => n.id === nodeId) || 
                 data.flatMap(d => d.children || []).find(n => n.id === nodeId);
    
    if (!node) return;
    
    if (node.type === 'file') {
      await fileSystemDB.deleteFile(nodeId);
    } else {
      await fileSystemDB.deleteFolder(nodeId);
    }
    window.dispatchEvent(new Event('file-system-change'));
  };

  if (loading) {
    return <div className="p-4 text-xs text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="h-full flex flex-col">
      <ScrollArea className="flex-1 overflow-auto">
        <div className="min-w-max">
          <FileTree
            data={data}
            selectedNodeId={selectedNode?.id}
            onNodeSelect={handleNodeSelect}
            onNodeCreate={handleNodeCreate}
            onNodeRename={handleNodeRename}
            onNodeDelete={handleNodeDelete}
          />
        </div>
      </ScrollArea>
    </div>
  );
}