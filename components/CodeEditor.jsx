import Editor from "@monaco-editor/react";
import { Tabs } from '@/components/Tabs';
import { useTabsStore } from '@/lib/useTabsStore';
import { useRef } from "react";
import { useEffect } from "react";
import { usePyodide } from "@/lib/hooks/usePyodide";


export default function CodeEditor() {
  const editorRef = useRef(null);
  const { setEditor, hasHydrated, setPyodideReady  } = useTabsStore();
   const { syncFile, runCode, isReady, isLoading } = usePyodide();

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    useTabsStore.getState().setEditor(editor);
  };

  const handleEditorChange = (value) => {
    useTabsStore.getState().handleEditorChange(value);
  };


 // In useEffect, verify functions are assigned
useEffect(() => {
  if (typeof window !== 'undefined') {
    window.__pyodideSync__ = syncFile;
    window.__pyodideRun__ = runCode;
  }
}, [syncFile, runCode]);

  // Update store when ready
  useEffect(() => {
    if (isReady) {
      setPyodideReady(true);
    }
  }, [isReady, setPyodideReady]);

  if (!hasHydrated) {
    return <div className="h-screen bg-slate-900 flex items-center justify-center text-white">Loading...</div>;
  }
  return (
    <div className="h-full flex flex-col">
      <Tabs editorInstance={editorRef.current} />
      <div className="flex-1 overflow-hidden">
        <Editor
          height="100%"
          language="python"
          theme="light"
          onMount={handleEditorDidMount}
          onChange={handleEditorChange}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            tabSize: 4,
            insertSpaces: true,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            wordWrap: "on",
            lineNumbers: "on",
            renderLineHighlight: "all",
          }}
        />
      </div>
    </div>
  );
}
