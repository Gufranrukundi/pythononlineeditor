import { create } from "zustand";
import { persist } from "zustand/middleware";
import fileSystemDB from "@/lib/db";

const DEFAULT_CODE = { README: "# Welcome\n\nStart editing your code!" };

// Helper to dispatch file system change events
const dispatchFileSystemChange = () => {
  window.dispatchEvent(new Event("file-system-change"));
};

export const useTabsStore = create(
  persist(
    (set, get) => ({
      // State
      tabs: [],
      activeTabId: null,
      editor: null,
      hasHydrated: false, // Track hydration status
      output: [],
      isPyodideReady: false,

      setHasHydrated: (value) => set({ hasHydrated: value }),

      // Actions
      setEditor: (editor) => {
        set({ editor });
        const { activeTabId, tabs } = get();
        if (activeTabId && editor) {
          const tab = tabs.find((t) => t.id === activeTabId);
          if (tab && tab.content !== undefined) {
            editor.setValue(tab.content);
          }
        }
      },

      getActiveTabContent: () => {
        const { activeTabId, tabs, editor } = get();
        if (!activeTabId) return "";

        // Get from editor if available (most current)
        if (editor && activeTabId !== "README") {
          return editor.getValue();
        }

        // Fallback to stored content
        const tab = tabs.find((t) => t.id === activeTabId);
        return tab?.content || "";
      },

      // setOutput: (output) => set({ output }),

      setOutput: (updater) => {
        set((state) => ({
          output:
            typeof updater === "function" ? updater(state.output) : updater,
        }));
      },

      // NEW: Set sync function from usePyodide
      setPyodideReady: (ready) => set({ isPyodideReady: ready }),

      // Verify and refresh tab content from DB
      loadTabFromDB: async (fileId) => {
        if (!fileId) return null;
        try {
          const file = await fileSystemDB.getFile(fileId);
          return file?.content || "";
        } catch (error) {
          console.error("Failed to load from DB:", error);
          return null;
        }
      },

      openTab: (newTab) => {
        const { tabs } = get();

        // Check for existing tab (by fileId for DB files, or path for local files)
        const existingTab = tabs.find((t) => {
          if (newTab.isLocal)
            return t.isLocal && t.filePath === newTab.filePath;
          return t.fileId && t.fileId === newTab.fileId;
        });

        if (existingTab) {
          get().switchTab(existingTab.id);
          return;
        }

        // Add new tab
        const tabToAdd = {
          ...newTab,
          id: newTab.fileId ? `file-${newTab.fileId}` : newTab.id,
        };

        set({
          tabs: [...tabs, tabToAdd],
          activeTabId: tabToAdd.id,
        });

        // Load content into editor
        const editor = get().editor;
        if (editor && newTab.content !== undefined) {
          editor.setValue(newTab.content);
        }
      },

      switchTab: async (tabId) => {
        const { activeTabId } = await get();
        const editor = await get().editor;

        const tab = get().tabs.find((t) => t.id === tabId);
        if (!tab) return;

        if (activeTabId === tabId) return; // Prevent redundant switches

        // Auto-save current tab before switching
        if (activeTabId) {
          await get().saveCurrentTab();
        }

        set({
          activeTabId: tabId,
        });

        // Load content
        if (editor) {
          // If it's a file from DB, get latest content
          if (tab.fileId) {
            const latestContent = await get().loadTabFromDB(tab.fileId);
            if (latestContent !== null) {
              editor.setValue(latestContent);
              // Update tab content in state
              set((state) => ({
                tabs: state.tabs.map((t) =>
                  t.id === tabId ? { ...t, content: latestContent } : t
                ),
              }));
            }
          } else if (tab.content !== undefined) {
            editor.setValue(tab.content);
          }
        }
      },

      closeTab: async (tabId) => {
        const { tabs, activeTabId } = get();
        const tabIndex = tabs.findIndex((t) => t.id === tabId);
        if (tabIndex === -1) return;

        // Save before closing if it's the active tab
        if (activeTabId === tabId) {
          await get().saveCurrentTab();
        }

        const updatedTabs = tabs.filter((t) => t.id !== tabId);

        // Switch to another tab if closing the active one
        if (activeTabId === tabId) {
          if (updatedTabs.length > 0) {
            const newIdx = Math.min(tabIndex, updatedTabs.length - 1);
            set({ tabs: updatedTabs }); // Update tabs first
            await get().switchTab(updatedTabs[newIdx].id);
          } else {
            // Open README when no tabs left
            get().openTab({
              id: "README",
              name: "README",
              content: DEFAULT_CODE.README,
              fileId: null,
            });
            const readmetab = {
              name: "README",
              id: "README",
              content: DEFAULT_CODE.README,
              fileId: null,
            };
            set({ tabs: [readmetab] });
            const editor = get().editor;
            if (editor) {
              editor.setValue(DEFAULT_CODE.README);
            }
          }
        } else {
          if (!tabs) {
            return;
          }
          set({ tabs: updatedTabs });
        }
      },

      saveCurrentTab: async () => {
        const { activeTabId, tabs, editor } = get();
        if (!editor || !activeTabId) return;

        const currentTab = tabs.find((t) => t.id === activeTabId);
        if (!currentTab || !currentTab.fileId) return;

        const content = editor.getValue();

        const updatedTabs = tabs.map((t) =>
          t.id === activeTabId ? { ...t, content } : t
        );
        set({ tabs: updatedTabs });

        try {
          await fileSystemDB.updateFile(currentTab.fileId, { content });
          dispatchFileSystemChange();

          const syncFn = window.__pyodideSync__;
          if (syncFn && currentTab.filePath) {
            // Ensure we're passing the correct data structure
            await syncFn({
              path: currentTab.filePath,
              content: content,
            });
          }
        } catch (error) {
          console.error("Auto-save failed:", error);
        }
      },

      // Replace runCode action:
      runCode: async () => {
        const code = get().getActiveTabContent();
        if (!code.trim()) {
          set({ output: [{ type: "error", data: "No code to run" }] });
          return;
        }

        set({ output: [] }); // Clear store output

        try {
          const files = await fileSystemDB.getAllFiles();
          const fileData = files
            .filter((f) => f.path && f.content !== undefined)
            .map((f) => ({
              path: f.path,
              content: f.content,
            }));

          const { activeTabId, tabs } = get();
          const activeTab = tabs.find((t) => t.id === activeTabId);
          const filePath = activeTab?.filePath || "main.py";
          const cwd = filePath.substring(0, filePath.lastIndexOf("/")) || "";

          const runFn = window.__pyodideRun__;

          if(activeTabId == "README") {
            set({output: [{type: "success", data: "you can not run readme file"}]})
            return;
          }

          if (runFn) {
            await runFn(code, fileData, cwd); // This triggers worker which updates store
          } else {
            throw new Error("Pyodide not initialized");
          }
        } catch (error) {
          set({ output: [{ type: "error", data: error.message }] });
        }
      },

      clearOutput: () => {
        set({ output: [] });
      },

      // Called by Monaco onChange for real-time updates
      handleEditorChange: (value) => {
        const { activeTabId, tabs } = get();
        if (!activeTabId) return;

        // Update tab content in state immediately
        const updatedTabs = tabs.map((t) =>
          t.id === activeTabId ? { ...t, content: value } : t
        );
        set({ tabs: updatedTabs });

        // Auto-save (debounce in production)
        get().saveCurrentTab();
      },

      initializeDefaultTab: async () => {
        const { tabs, hasHydrated } = await get();
        if (!hasHydrated || tabs.length > 0) return;
        if (tabs.length == 0) {
          await get().openTab({
            id: "README",
            name: "README",
            content: DEFAULT_CODE.README,
            fileId: null,
          });
        }
        // } else {
        //   const id = tabs.find((t) => t.id === activeTabId)?.id;
        //   await get().switchTab(id);
        // }
      },
    }),
    {
      name: "tabs",
      partialize: (state) => ({
        tabs: state.tabs,
        activeTabId: state.activeTabId,
      }),
      onRehydrateStorage: () => (state) => {
        // Mark hydration as complete
        state?.setHasHydrated(true);
        // Initialize default tab after hydration
        state?.initializeDefaultTab();
      },
    }
  )
);

// Global references for worker communication
if (typeof window !== "undefined") {
  window.__pyodideSync__ = null;
  window.__pyodideRun__ = null;
}
