import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";


export default function EditorTabs() {
  const tab = {
    id: 1,
    name: "demo.py",
    type: "file",
    isDirty: false,
    content: "print('Hello, World!')",
  };

  const activeTabId = 1;

  return (
    <div className="flex h-9 border-b border-border bg-background overflow-x-auto">
      <div
        key={tab.id}
        className={cn(
          "flex items-center h-full px-3 border-r border-border cursor-pointer group",
          activeTabId === tab.id ? "bg-background" : "bg-muted",
          tab.isDirty && "italic"
        )}
      >
        <i
          className={cn(
            "codicon mr-2 text-muted-foreground",
            tab.type === "folder" ? "codicon-folder" : "codicon-file"
          )}
        />
        <span className="text-xs text-foreground">{tab.name}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-5 w-5 p-0 ml-2 opacity-0 group-hover:opacity-100"
        >
          <i className="codicon codicon-close text-xs" />
        </Button>
      </div>
    </div>
  );
}
