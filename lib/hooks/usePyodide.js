import { useState, useEffect, useRef, useCallback } from 'react';
import { useTabsStore } from '@/lib/useTabsStore';

export const usePyodide = () => {
  const workerRef = useRef(null);
  const isInitializedRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    const workerCode = `
      importScripts('https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js');
      
      let pyodide = null;
      let isInitialized = false;
      let moduleReloader = null;

      class ModuleReloader {
        constructor(pyodideInstance) {
          this.pyodide = pyodideInstance;
          this.syncedModules = new Set();
        }

        toModuleName(path) {
          return path.trim()
            .replace(/^\\/\\?workspace\\//, "")
            .replace(/^\\//, "")
            .replace(/\\.py$/, "")
            .replace(/\\//g, ".");
        }

        writeToPyodide(path, content) {
          if (!this.pyodide || !this.pyodide.FS) return;
                    
          path = path.replace(/^\\/*/, "");
          const full = \`/workspace/\${path}\`;
          const dirPath = full.substring(0, full.lastIndexOf("/"));
          const parts = dirPath.split("/").filter(p => p.length > 0);
          let build = "";

          for (let part of parts) {
            build += "/" + part;
            try { this.pyodide.FS.mkdir(build); } catch (_) {}
          }

          // Create __init__.py files for Python packages
          if (parts.length > 0) {
            for (let i = 1; i <= parts.length; i++) {
              const initPath = parts.slice(0, i).join('/');
              try {
                this.pyodide.FS.writeFile(\`/workspace/\${initPath}/__init__.py'', { encoding: "utf8" }\`);
              } catch (_) {}
            }
          }

          try {
            this.pyodide.FS.writeFile(full, content, { encoding: "utf8" });
            this.syncedModules.add(this.toModuleName(path));
          } catch (err) {
            try {
              this.pyodide.FS.unlink(full);
              this.pyodide.FS.writeFile(full, content, { encoding: "utf8" });
              this.syncedModules.add(this.toModuleName(path));
            } catch (err2) {
              console.error("FS write error:", err2);
            }
          }
        }

        async clearAllSyncedModules() {
          if (!this.pyodide || this.syncedModules.size === 0) return;
          
          await this.pyodide.runPythonAsync(\`
import sys, importlib
keep_modules = ['sys', 'builtins', 'io', 'os', 'importlib']
modules_to_delete = [m for m in list(sys.modules.keys()) if not m.startswith('_') and m not in keep_modules]
for m in modules_to_delete:
    if m in sys.modules:
        try:
            del sys.modules[m]
        except:
            pass
importlib.invalidate_caches()
          \`);
          
          this.syncedModules.clear();
        }

        async fullReload(allFiles) {
          if (!this.pyodide) return;
          
          await this.clearAllSyncedModules();
          
          for (let f of allFiles) {
            if (!f.path || f.content === undefined) continue;
            this.writeToPyodide(f.path, f.content);
          }
          
          await this.pyodide.runPythonAsync(\`
import sys
if '/workspace' not in sys.path:
    sys.path.insert(0, '/workspace')
if '' not in sys.path:
    sys.path.insert(0, '')
          \`);
        }
      }

      async function getPyodide() {
        if (!pyodide) {
          pyodide = await loadPyodide();
          moduleReloader = new ModuleReloader(pyodide);
          
          await pyodide.runPythonAsync(\`
import sys
if '/workspace' not in sys.path:
    sys.path.append('/workspace')
          \`);
          
          try { pyodide.FS.mkdir('/workspace'); } catch (e) {}
          isInitialized = true;
        }
        return pyodide;
      }

      self.onmessage = async (event) => {
        const { id, type, code, files, fileData, cwd } = event.data;

        if (id === 'init') {
          await getPyodide();
          self.postMessage({ id: 'init', success: true, initialized: true });
          return;
        }

        if (!isInitialized) {
          self.postMessage({ id, success: false, error: 'Not initialized' });
          return;
        }

        try {
          if (type === 'exec') {
            const fileList = Array.isArray(files) ? files : [];
            
            if (fileList.length > 0) {
              await moduleReloader.fullReload(fileList);
            }

            const py = await getPyodide();
            
            await py.runPythonAsync(\`
import sys, io, os

# Set package context for relative imports
if '\${cwd}' and '\${cwd}'.count('/') > 0:
    __package__ = '\${cwd}'.replace('/', '.')
else:
    __package__ = '\${cwd}'

if '\${cwd}' and '/workspace/\${cwd}' not in sys.path:
    sys.path.insert(0, '/workspace/\${cwd}')
stdout_buffer = io.StringIO()
stderr_buffer = io.StringIO()
sys.stdout = stdout_buffer
sys.stderr = stderr_buffer
            \`);
            
            try {
              const result = await py.runPythonAsync(code);
              
              const stdout = await py.runPythonAsync("stdout_buffer.getvalue()");
              const stderr = await py.runPythonAsync("stderr_buffer.getvalue()");
              await py.runPythonAsync("sys.stdout = sys.__stdout__; sys.stderr = sys.__stderr__");
              
              const output = [];
              if (stdout.trim()) output.push({ type: 'stdout', data: stdout });
              if (stderr.trim()) output.push({ type: 'stderr', data: stderr });
              if (result !== undefined && result !== 'None') {
                output.push({ type: 'result', data: result.toString() });
              }
              
              self.postMessage({ id, success: true, output });
            } catch (error) {
              await py.runPythonAsync("sys.stdout = sys.__stdout__; sys.stderr = sys.__stderr__");
              self.postMessage({ id, success: false, error: error.message });
            }
          } else if (type === 'sync') {
            await moduleReloader.syncFile(fileData);
            self.postMessage({ id, success: true });
          }
        } catch (error) {
          self.postMessage({ id, success: false, error: error.message });
        }
      };
    `;
    
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const worker = new Worker(URL.createObjectURL(blob));
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const { id, success, output, error, initialized } = e.data;
      
      if (id === 'init' && initialized) {
        isInitializedRef.current = true;
        setIsLoading(false);
        return;
      }
      
      if (id.startsWith('sync-')) return;
      
      setIsRunning(false);
      
      if (success) {
        useTabsStore.getState().setOutput(prev => [...prev, ...output]);
      } else {
        useTabsStore.getState().setOutput(prev => [...prev, { type: 'error', data: error }]);
      }
    };

    worker.onerror = (e) => {
      setIsRunning(false);
      useTabsStore.getState().setOutput(prev => [...prev, { type: 'error', data: e.message }]);
    };

    worker.postMessage({ id: 'init', type: 'init' });
    
    return () => {
      worker.terminate();
      isInitializedRef.current = false;
    };
  }, []);

  const runCode = useCallback(async (code, allFiles = [], cwd = '') => {
    
    if (!workerRef.current || isRunning || !isInitializedRef.current) {
      if (!isInitializedRef.current) {
        console.warn('Pyodide still initializing...');
      }
      return;
    }
    
    setIsRunning(true);
    const id = `exec-${Date.now()}-${Math.random()}`;
    workerRef.current.postMessage({ id, type: 'exec', code, files: allFiles, cwd });
  }, [isRunning]);

  const syncFile = useCallback(async (fileData) => {
    if (!workerRef.current || !isInitializedRef.current) {
      console.warn('Pyodide not ready for sync');
      return false;
    }
    
    
    const id = `sync-${Date.now()}-${Math.random()}`;
    workerRef.current.postMessage({ id, type: 'sync', fileData });
    return true;
  }, []);

  return {
    isLoading,
    isRunning,
    runCode,
    clearOutput: () => useTabsStore.getState().setOutput([]),
    syncFile,
    isReady: isInitializedRef.current,
  };
};