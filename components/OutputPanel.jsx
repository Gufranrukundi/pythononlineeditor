import { useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { usePyodide } from '@/lib/hooks/usePyodide';
import { useTabsStore } from '@/lib/useTabsStore';
import { Play, Trash2, AlertCircle, CheckCircle2, Clock } from 'lucide-react';

export default function OutputPanel() {
  const { isPyodideReady, output, clearOutput } = useTabsStore();
const { isLoading, isRunning } = usePyodide();
  const safeOutput = Array.isArray(output) ? output : [];

  const handleRun = useCallback(async () => {
    // Get runCode from store which properly loads files
    const { runCode } = useTabsStore.getState();
    await runCode();
  }, []);

   const handleClear = useCallback(() => {
    clearOutput();
  }, [clearOutput]);

  return (
    <div className="h-full flex flex-col bg-background border-t border-border">
      <div className="flex items-center h-9 px-2 border-b border-border bg-muted/50">
        <span className="text-xs font-semibold text-foreground">OUTPUT</span>
        
        {/* Status indicators */}
        {isLoading && (
          <span className="ml-2 text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3 animate-spin" />
            Loading Python...
          </span>
        )}
        
        {isRunning && (
          <span className="ml-2 text-xs text-yellow-600 flex items-center gap-1 animate-pulse">
            <div className="h-2 w-2 bg-yellow-500 rounded-full" />
            Running...
          </span>
        )}
        
        {!isRunning && safeOutput.length > 0 && !safeOutput.some(o => o.type === 'error' || o.type === 'stderr') && (
          <span className="ml-2 text-xs text-green-600 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Success
          </span>
        )}
        
        {!isRunning && safeOutput.some(o => o.type === 'error' || o.type === 'stderr') && (
          <span className="ml-2 text-xs text-red-600 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Errors
          </span>
        )}

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={handleRun}
            disabled={isLoading || isRunning}
          >
            <Play className={`h-3 w-3 mr-1 ${isRunning ? 'animate-spin' : ''}`} />
            {isRunning ? "Running..." : "Run"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={handleClear}
            disabled={isRunning}
          >
            <Trash2 className="h-3 w-3 mr-1" />
            Clear
          </Button>
        </div>
      </div>
      
      <ScrollArea className="flex-1 p-2 font-mono text-xs"  key={safeOutput.length}>
        <pre className="whitespace-pre-wrap min-h-full">
          {safeOutput.length === 0 && !isRunning && !isLoading && (
            <span className="text-muted-foreground">Click Run to execute Python code...</span>
          )}
          
          {safeOutput.map((item, idx) => (
            <div 
              key={`${item.type}-${idx}`}
              className={`${
                item.type === 'error' || item.type === 'stderr' 
                  ? 'text-red-500' 
                  : item.type === 'result'
                  ? 'text-blue-500 font-semibold'
                  : 'text-foreground'
              } mb-1`}
            >
              {item.data}
            </div>
          ))}
          
          {isRunning && safeOutput.length === 0 && (
            <span className="text-muted-foreground">Executing...</span>
          )}
        </pre>
      </ScrollArea>
    </div>
  );
}