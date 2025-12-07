import React, { useEffect, useRef } from 'react';
import { useTabsStore } from '@/lib/useTabsStore';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';


export const Tabs = ({ editorInstance }) => {
  const { 
    tabs, 
    activeTabId, 
    setEditor, 
    switchTab, 
    closeTab,
    initializeDefaultTab
  } = useTabsStore();

  // Prevent duplicate initialization with a ref
  const initialized = useRef(false);

  // Set editor instance
  useEffect(() => {
    if (editorInstance) {
      setEditor(editorInstance);
    }
  }, [editorInstance, setEditor]);

  // Initialize default tab only once
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      initializeDefaultTab();
    }
  }, [initializeDefaultTab]);

  const handleTabClick = async (e, tabId) => {
    if (e.target.closest('.tab-close')) {
      e.stopPropagation();
      await closeTab(tabId);
    } else {
      await switchTab(tabId);
    }
  };

  return (
    <ScrollArea className="w-full px-1 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
    <div className="flex">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className={`editor-tab 
            flex items-center gap-2 px-3 py-2 border-r border-slate-700 
            cursor-pointer bg-slate-500 hover:bg-slate-800 transition-colors
            ${activeTabId === tab.id ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
          onClick={(e) => handleTabClick(e, tab.id)}
        >
          <svg className="tab-icon w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
            <polyline points="13 2 13 9 20 9"></polyline>
          </svg>
          
          <span className="tab-name text-sm">{tab.name}</span>
          
          <svg className="tab-close w-4 h-4 hover:bg-slate-600 rounded" 
               viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </div>
      ))}
    </div>
    <ScrollBar orientation="horizontal"/>
    </ScrollArea>
  );
};

