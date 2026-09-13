"use strict";
const electron = require("electron");
const require$$1$1 = require("path");
const require$$1 = require("os");
const require$$0 = require("child_process");
const require$$2 = require("events");
var src$1 = { exports: {} };
const { spawn } = require$$0;
const { EOL } = require$$1;
const EE_PROPS = Object.getOwnPropertyNames(require$$2.EventEmitter.prototype).filter((name) => !name.startsWith("_")).concat(["kill", "ref", "unref"]);
const eos = (stream, listener, buffer = []) => stream[listener] ? stream[listener].on("data", (data) => buffer.push(data)) && buffer : buffer;
const createChildProcessError = ({ cmd, cmdArgs, childProcess }) => {
  const command = `${cmd} ${cmdArgs.join(" ")}`;
  let message = `The command spawned as:${EOL}${EOL}`;
  message += `  \`${command}\`${EOL}${EOL}`;
  message += `exited with:${EOL}${EOL}`;
  message += `  \`{ signal: '${childProcess.signalCode}', code: ${childProcess.exitCode} }\` ${EOL}${EOL}`;
  message += `with the following trace:${EOL}`;
  const error = new Error(message);
  error.command = command;
  error.name = "ChildProcessError";
  Object.keys(childProcess).filter((key) => !key.startsWith("_") && !["stdio", "stdin"].includes(key)).forEach((key) => {
    error[key] = childProcess[key];
  });
  return error;
};
const clean = (str) => str.trim().replace(/\n$/, "");
const parse$1 = (buffer, { json } = {}) => (encoding, start, end) => {
  const data = clean(Buffer.concat(buffer).toString(encoding, start, end));
  return json ? JSON.parse(data) : data;
};
const extend = (defaults) => (input, args2, options) => {
  const arrayForm = args2 instanceof Array;
  if (!arrayForm) {
    options = args2;
    args2 = [];
  }
  const [cmd, ...cmdArgs] = arrayForm ? [input, ...args2.filter((arg) => arg != null && arg !== false)] : input.split(" ").filter(Boolean);
  let childProcess;
  const promise = new Promise((resolve, reject) => {
    const opts = { ...defaults, ...options };
    childProcess = spawn(cmd, cmdArgs, opts);
    const stdout = eos(childProcess, "stdout");
    const stderr = eos(childProcess, "stderr");
    childProcess.on("error", reject).on("close", (exitCode) => {
      Object.defineProperty(childProcess, "stdout", {
        get: parse$1(stdout, opts)
      });
      Object.defineProperty(childProcess, "stderr", { get: parse$1(stderr) });
      if (exitCode !== 0) {
        const error = createChildProcessError({ cmd, cmdArgs, childProcess });
        if (opts.reject !== false) return reject(error);
        childProcess.error = error;
      }
      return resolve(childProcess);
    });
  });
  const subprocess = Object.assign(promise, childProcess);
  if (childProcess) {
    EE_PROPS.forEach((name) => subprocess[name] = childProcess[name].bind(childProcess));
  }
  return subprocess;
};
const $$1 = extend();
$$1.extend = extend;
$$1.json = $$1.extend({ json: true });
var src = $$1;
const match = (array, value) => array.some((x) => x instanceof RegExp ? x.test(value) : x === value);
const dargs$1 = (object, options) => {
  const arguments_ = [];
  let extraArguments = [];
  let separatedArguments = [];
  options = {
    useEquals: true,
    shortFlag: true,
    ...options
  };
  const makeArguments = (key, value) => {
    const prefix = options.shortFlag && key.length === 1 ? "-" : "--";
    const theKey = options.allowCamelCase ? key : key.replace(/[A-Z]/g, "-$&").toLowerCase();
    key = prefix + theKey;
    if (options.useEquals) {
      arguments_.push(key + (value ? `=${value}` : ""));
    } else {
      arguments_.push(key);
      if (value) {
        arguments_.push(value);
      }
    }
  };
  const makeAliasArg = (key, value) => {
    arguments_.push(`-${key}`);
    if (value) {
      arguments_.push(value);
    }
  };
  for (let [key, value] of Object.entries(object)) {
    let pushArguments = makeArguments;
    if (Array.isArray(options.excludes) && match(options.excludes, key)) {
      continue;
    }
    if (Array.isArray(options.includes) && !match(options.includes, key)) {
      continue;
    }
    if (typeof options.aliases === "object" && options.aliases[key]) {
      key = options.aliases[key];
      pushArguments = makeAliasArg;
    }
    if (key === "--") {
      if (!Array.isArray(value)) {
        throw new TypeError(
          `Expected key \`--\` to be Array, got ${typeof value}`
        );
      }
      separatedArguments = value;
      continue;
    }
    if (key === "_") {
      if (!Array.isArray(value)) {
        throw new TypeError(
          `Expected key \`_\` to be Array, got ${typeof value}`
        );
      }
      extraArguments = value;
      continue;
    }
    if (value === true) {
      pushArguments(key, "");
    }
    if (value === false && !options.ignoreFalse) {
      pushArguments(`no-${key}`);
    }
    if (typeof value === "string") {
      pushArguments(key, value);
    }
    if (typeof value === "number" && !Number.isNaN(value)) {
      pushArguments(key, String(value));
    }
    if (Array.isArray(value)) {
      for (const arrayValue of value) {
        pushArguments(key, arrayValue);
      }
    }
  }
  for (const argument of extraArguments) {
    arguments_.push(String(argument));
  }
  if (separatedArguments.length > 0) {
    arguments_.push("--");
  }
  for (const argument of separatedArguments) {
    arguments_.push(String(argument));
  }
  return arguments_;
};
var dargs_1 = dargs$1;
var isUnix$1 = (platform = "") => {
  platform = platform.toLowerCase();
  return [
    "aix",
    "android",
    "darwin",
    "freebsd",
    "linux",
    "openbsd",
    "sunos"
  ].indexOf(platform) !== -1;
};
const isUnix = isUnix$1;
const path = require$$1$1;
const PLATFORM_WIN = "win32";
const PLATFORM_UNIX = "unix";
const YOUTUBE_DL_HOST = process.env.YOUTUBE_DL_HOST ?? "https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest";
const YOUTUBE_DL_DIR = process.env.YOUTUBE_DL_DIR ?? path.join(__dirname, "..", "bin");
const YOUTUBE_DL_PLATFORM = process.env.YOUTUBE_DL_PLATFORM ?? isUnix(process.platform) ? PLATFORM_UNIX : PLATFORM_WIN;
const YOUTUBE_DL_FILENAME = process.env.YOUTUBE_DL_FILENAME || "yt-dlp";
const YOUTUBE_DL_FILE = !YOUTUBE_DL_FILENAME.endsWith(".exe") && YOUTUBE_DL_PLATFORM === "win32" ? `${YOUTUBE_DL_FILENAME}.exe` : YOUTUBE_DL_FILENAME;
const YOUTUBE_DL_PATH = path.join(YOUTUBE_DL_DIR, YOUTUBE_DL_FILE);
const YOUTUBE_DL_SKIP_DOWNLOAD = process.env.YOUTUBE_DL_SKIP_DOWNLOAD;
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
var constants$1 = {
  GITHUB_TOKEN,
  YOUTUBE_DL_DIR,
  YOUTUBE_DL_FILE,
  YOUTUBE_DL_FILENAME,
  YOUTUBE_DL_HOST,
  YOUTUBE_DL_PATH,
  YOUTUBE_DL_PLATFORM,
  YOUTUBE_DL_SKIP_DOWNLOAD
};
const $ = src;
const dargs = dargs_1;
const constants = constants$1;
const args = (flags = {}) => dargs(flags, { useEquals: false }).filter(Boolean);
const isJSON = (str = "") => str.startsWith("{");
const parse = ({ stdout, stderr, ...details }) => {
  if (details.exitCode === 0) {
    return isJSON(stdout) ? JSON.parse(stdout) : stdout;
  }
  throw Object.assign(new Error(stderr), { stderr, stdout }, details);
};
const create = (binaryPath) => {
  const fn = (...fnArgs) => fn.exec(...fnArgs).then(parse).catch(parse);
  fn.exec = (url, flags, opts = {}) => $(binaryPath, [...args(flags), "--", url].filter(Boolean), opts);
  return fn;
};
const update = (binaryPath = constants.YOUTUBE_DL_PATH) => $(binaryPath, ["-U"]);
const defaultInstance = create(constants.YOUTUBE_DL_PATH);
src$1.exports = defaultInstance;
src$1.exports.youtubeDl = defaultInstance;
var create_1 = src$1.exports.create = create;
src$1.exports.update = update;
src$1.exports.args = args;
src$1.exports.isJSON = isJSON;
src$1.exports.constants = constants;
const ytDlpPath = require$$1$1.join(__dirname, "../node_modules/youtube-dl-exec/bin/yt-dlp.exe");
const youtubedl = create_1(ytDlpPath);
const isDev = process.env.NODE_ENV === "development" || !electron.app.isPackaged;
let mainWindow = null;
function createWindow() {
  mainWindow = new electron.BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: require$$1$1.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
      // Easier for streaming from external sources
    }
  });
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(require$$1$1.join(__dirname, "../dist/index.html"));
  }
}
electron.app.whenReady().then(() => {
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    electron.app.quit();
  }
});
electron.ipcMain.handle("getStreamUrl", async (_, videoId) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  console.log(`
🎵 [Local yt-dlp] Extracting direct stream for ${videoId}...`);
  try {
    const output = await youtubedl(url, {
      dumpJson: true,
      format: "bestaudio/best",
      noWarnings: true,
      quiet: true,
      noPlaylist: true
    });
    console.log(`✅ [Local yt-dlp] Stream extracted successfully!`);
    return output.url || null;
  } catch (error) {
    console.error("Error extracting stream:", error);
    return null;
  }
});
electron.ipcMain.handle("downloadAudio", async (_, { videoId, title }) => {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const downloadsPath = require$$1$1.join(require$$1.homedir(), "Downloads");
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, "_");
  const outputPath = require$$1$1.join(downloadsPath, `${safeTitle}.%(ext)s`);
  console.log(`
⬇️ [Local yt-dlp] Downloading ${title} to ${downloadsPath}...`);
  try {
    await youtubedl(url, {
      format: "bestaudio/best",
      extractAudio: true,
      audioFormat: "mp3",
      audioQuality: 0,
      output: outputPath,
      noWarnings: true,
      quiet: true,
      noPlaylist: true
    });
    console.log(`✅ [Local yt-dlp] Download finished successfully!`);
    return { success: true };
  } catch (error) {
    console.error("❌ [Local yt-dlp] Error downloading audio:", error);
    return { success: false, error: error.message };
  }
});
