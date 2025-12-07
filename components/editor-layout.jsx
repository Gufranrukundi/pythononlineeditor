"use client";

import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "./ui/resizable";
import Navbar from "@/components/navbar";
import FileExplorer from "@/components/file-explorer";
import { useState } from "react";
import CodeEditor from "@/components/CodeEditor";
import OutputPanel from "@/components/OutputPanel";


export default function EditorLayout() {
  
  return (
    <div className="h-screen flex flex-col">
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar />
        <main className="w-full h-full">
          <ResizablePanelGroup direction="horizontal">
            <ResizablePanel defaultSize={20} minSize={15}>
              <div className="h-full flex flex-col border-r border-border">
                <FileExplorer />
              </div>
            </ResizablePanel>
            <ResizableHandle
              withHandle
              className="cursor-col-resize bg-border data-[resize-handle-state=drag]:bg-primary data-[resize-handle-state=hover]:bg-muted transition-colors"
            />
            <ResizablePanel defaultSize={80}>
              <ResizablePanelGroup direction="vertical">
                <ResizablePanel defaultSize={60} minSize={10}>
                    <CodeEditor />
                </ResizablePanel>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize={40} minSize={5}>
                  <OutputPanel />
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>
          </ResizablePanelGroup>
        </main>
      </div>
    </div>
  );
}
