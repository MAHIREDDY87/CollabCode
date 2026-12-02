
  import React, { useEffect, useRef, useState } from "react";
  import { io } from "socket.io-client";
  import Editor from "@monaco-editor/react";
  import { useParams } from "react-router-dom";
  import { useMutation } from "@tanstack/react-query";
  import axios from "axios";

  const socket = io(`https://${window.location.hostname}:5000`, {
    autoConnect: true,
    reconnection: true,
  });

  export default function RoomPage() {
    const { id: roomId } = useParams();

    const [code, setCode] = useState(null);
    const [input, setInput] = useState("");
    const [output, setOutput] = useState("");
    const [language, setLanguage] = useState("cpp");
    const [jobId, setJobId] = useState("");

    const editorRef = useRef(null);
    const skipEmitRef = useRef(false);
    const roomIdRef = useRef(roomId);

    // Keep the current room ID available to editor callbacks.
    useEffect(() => {
      roomIdRef.current = roomId;
    }, [roomId]);

    // Join the room and receive its current code.
    useEffect(() => {
      if (!roomId) return;

      setCode(null);

      const handleConnect = () => {
        console.log("Socket connected:", socket.id);
        socket.emit("join-room", roomId);
      };

      const handleCodeUpdate = ({ code: newCode } = {}) => {
        if (typeof newCode !== "string") {
          console.error("Invalid code-update payload:", newCode);
          return;
        }

        setCode(newCode);

        const editor = editorRef.current;

        if (editor && editor.getValue() !== newCode) {
          skipEmitRef.current = true;
          editor.setValue(newCode);
        }
      };

      const handleConnectError = (error) => {
        console.error("Socket connection error:", error.message);
      };

      socket.on("connect", handleConnect);
      socket.on("code-update", handleCodeUpdate);
      socket.on("connect_error", handleConnectError);

      // The socket may already be connected when this component mounts.
      if (socket.connected) {
        socket.emit("join-room", roomId);
      }

      return () => {
        socket.off("connect", handleConnect);
        socket.off("code-update", handleCodeUpdate);
        socket.off("connect_error", handleConnectError);

        // Do not disconnect the shared socket here.
      };
    }, [roomId]);

    // Fetch the execution result.
    const { mutateAsync: getOutput } = useMutation({
      mutationFn: async (currentJobId) => {
        const response = await axios.get(
          `https://${window.location.hostname}:5010/output/${currentJobId}`
        );

        return response.data.output;
      },
    });

    // Submit code for execution.
    const { mutate: runCode, isPending: isRunning } = useMutation({
      mutationFn: async () => {
        if (code === null) {
          throw new Error("Room code is still loading.");
        }

        const response = await axios.post(
          `https://${window.location.hostname}:5010/submit-code`,
          {
            roomId,
            language,
            code,
            input,
          }
        );

        return response.data;
      },

      onSuccess: async (data) => {
        const currentJobId = data.jobId;
        setJobId(currentJobId);
        setOutput("Running...");

        for (let attempt = 0; attempt < 10; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 1000));

          try {
            const result = await getOutput(currentJobId);

            if (typeof result === "string" && result.trim() !== "") {
              setOutput(result);
              return;
            }
          } catch (error) {
            console.error("Output polling error:", error);
          }
        }

        setOutput("Timed out. No output received.");
      },

      onError: (error) => {
        console.error("Code execution failed:", error);
        setOutput(
          error.response?.data?.error ||
            error.message ||
            "Code execution failed."
        );
      },
    });

    // Connect Monaco editor.
    const handleEditorMount = (editor) => {
      editorRef.current = editor;

      editor.onDidChangeModelContent(() => {
        if (skipEmitRef.current) {
          skipEmitRef.current = false;
          return;
        }

        const updatedCode = editor.getValue();

        setCode(updatedCode);

        const currentRoomId = roomIdRef.current;

        if (currentRoomId && socket.connected) {
          socket.emit("code-change", {
            roomId: currentRoomId,
            code: updatedCode,
          });
        }
      });

      // Apply code if it arrived before Monaco mounted.
      if (code !== null && editor.getValue() !== code) {
        skipEmitRef.current = true;
        editor.setValue(code);
      }
    };

    return (
      <div className="flex flex-col h-screen">
        <div className="flex-1">
          <Editor
            height="100%"
            language={language === "cpp" ? "cpp" : language}
            value={code ?? "// Loading room code..."}
            theme="vs-dark"
            onMount={handleEditorMount}
            options={{
              readOnly: code === null,
              minimap: { enabled: false },
            }}
          />
        </div>

        <div className="bg-gray-100 dark:bg-gray-800 p-4 border-t">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">
                Input
              </label>

              <textarea
                className="w-full h-24 p-2 border rounded-md bg-white dark:bg-gray-900 dark:text-white"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Enter input here"
              />
            </div>

            <div className="flex flex-col mb-4">
              <label
                htmlFor="language"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Select Language
              </label>

              <div className="flex items-center gap-2">
                <select
                  id="language"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                  className="p-2 border rounded-md bg-white dark:bg-gray-900 dark:text-white"
                >
                  <option value="cpp">C++</option>
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                </select>

                <button
                  onClick={() => runCode()}
                  disabled={isRunning || code === null}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition disabled:opacity-50"
                >
                  {isRunning ? "Running..." : "Run"}
                </button>
              </div>
            </div>

            <div className="flex-1">
              <label className="block mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">
                Output
              </label>

              <textarea
                className="w-full h-24 p-2 border rounded-md bg-gray-100 dark:bg-gray-900 dark:text-white"
                value={output}
                readOnly
                placeholder="Program output will appear here"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }
