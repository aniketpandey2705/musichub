"use strict";
const electron = require("electron");
const require$$1 = require("path");
const url = require("url");
const os = require("os");
const require$$0$2 = require("fs");
const require$$0 = require("constants");
const require$$0$1 = require("stream");
const require$$4 = require("util");
const require$$5 = require("assert");
const youtubeDlExec = require("youtube-dl-exec");
const https = require("https");
var _documentCurrentScript = typeof document !== "undefined" ? document.currentScript : null;
var commonjsGlobal = typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : typeof self !== "undefined" ? self : {};
function getDefaultExportFromCjs(x) {
  return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, "default") ? x["default"] : x;
}
var fs$i = {};
var universalify$1 = {};
universalify$1.fromCallback = function(fn) {
  return Object.defineProperty(function(...args) {
    if (typeof args[args.length - 1] === "function") fn.apply(this, args);
    else {
      return new Promise((resolve, reject) => {
        args.push((err, res) => err != null ? reject(err) : resolve(res));
        fn.apply(this, args);
      });
    }
  }, "name", { value: fn.name });
};
universalify$1.fromPromise = function(fn) {
  return Object.defineProperty(function(...args) {
    const cb = args[args.length - 1];
    if (typeof cb !== "function") return fn.apply(this, args);
    else {
      args.pop();
      fn.apply(this, args).then((r) => cb(null, r), cb);
    }
  }, "name", { value: fn.name });
};
var constants = require$$0;
var origCwd = process.cwd;
var cwd = null;
var platform = process.env.GRACEFUL_FS_PLATFORM || process.platform;
process.cwd = function() {
  if (!cwd)
    cwd = origCwd.call(process);
  return cwd;
};
try {
  process.cwd();
} catch (er) {
}
if (typeof process.chdir === "function") {
  var chdir = process.chdir;
  process.chdir = function(d) {
    cwd = null;
    chdir.call(process, d);
  };
  if (Object.setPrototypeOf) Object.setPrototypeOf(process.chdir, chdir);
}
var polyfills$1 = patch$1;
function patch$1(fs2) {
  if (constants.hasOwnProperty("O_SYMLINK") && process.version.match(/^v0\.6\.[0-2]|^v0\.5\./)) {
    patchLchmod(fs2);
  }
  if (!fs2.lutimes) {
    patchLutimes(fs2);
  }
  fs2.chown = chownFix(fs2.chown);
  fs2.fchown = chownFix(fs2.fchown);
  fs2.lchown = chownFix(fs2.lchown);
  fs2.chmod = chmodFix(fs2.chmod);
  fs2.fchmod = chmodFix(fs2.fchmod);
  fs2.lchmod = chmodFix(fs2.lchmod);
  fs2.chownSync = chownFixSync(fs2.chownSync);
  fs2.fchownSync = chownFixSync(fs2.fchownSync);
  fs2.lchownSync = chownFixSync(fs2.lchownSync);
  fs2.chmodSync = chmodFixSync(fs2.chmodSync);
  fs2.fchmodSync = chmodFixSync(fs2.fchmodSync);
  fs2.lchmodSync = chmodFixSync(fs2.lchmodSync);
  fs2.stat = statFix(fs2.stat);
  fs2.fstat = statFix(fs2.fstat);
  fs2.lstat = statFix(fs2.lstat);
  fs2.statSync = statFixSync(fs2.statSync);
  fs2.fstatSync = statFixSync(fs2.fstatSync);
  fs2.lstatSync = statFixSync(fs2.lstatSync);
  if (fs2.chmod && !fs2.lchmod) {
    fs2.lchmod = function(path2, mode, cb) {
      if (cb) process.nextTick(cb);
    };
    fs2.lchmodSync = function() {
    };
  }
  if (fs2.chown && !fs2.lchown) {
    fs2.lchown = function(path2, uid, gid, cb) {
      if (cb) process.nextTick(cb);
    };
    fs2.lchownSync = function() {
    };
  }
  if (platform === "win32") {
    fs2.rename = typeof fs2.rename !== "function" ? fs2.rename : function(fs$rename) {
      function rename2(from, to, cb) {
        var start = Date.now();
        var backoff = 0;
        fs$rename(from, to, function CB(er) {
          if (er && (er.code === "EACCES" || er.code === "EPERM" || er.code === "EBUSY") && Date.now() - start < 6e4) {
            setTimeout(function() {
              fs2.stat(to, function(stater, st) {
                if (stater && stater.code === "ENOENT")
                  fs$rename(from, to, CB);
                else
                  cb(er);
              });
            }, backoff);
            if (backoff < 100)
              backoff += 10;
            return;
          }
          if (cb) cb(er);
        });
      }
      if (Object.setPrototypeOf) Object.setPrototypeOf(rename2, fs$rename);
      return rename2;
    }(fs2.rename);
  }
  fs2.read = typeof fs2.read !== "function" ? fs2.read : function(fs$read) {
    function read(fd, buffer, offset, length, position, callback_) {
      var callback;
      if (callback_ && typeof callback_ === "function") {
        var eagCounter = 0;
        callback = function(er, _, __) {
          if (er && er.code === "EAGAIN" && eagCounter < 10) {
            eagCounter++;
            return fs$read.call(fs2, fd, buffer, offset, length, position, callback);
          }
          callback_.apply(this, arguments);
        };
      }
      return fs$read.call(fs2, fd, buffer, offset, length, position, callback);
    }
    if (Object.setPrototypeOf) Object.setPrototypeOf(read, fs$read);
    return read;
  }(fs2.read);
  fs2.readSync = typeof fs2.readSync !== "function" ? fs2.readSync : /* @__PURE__ */ function(fs$readSync) {
    return function(fd, buffer, offset, length, position) {
      var eagCounter = 0;
      while (true) {
        try {
          return fs$readSync.call(fs2, fd, buffer, offset, length, position);
        } catch (er) {
          if (er.code === "EAGAIN" && eagCounter < 10) {
            eagCounter++;
            continue;
          }
          throw er;
        }
      }
    };
  }(fs2.readSync);
  function patchLchmod(fs22) {
    fs22.lchmod = function(path2, mode, callback) {
      fs22.open(
        path2,
        constants.O_WRONLY | constants.O_SYMLINK,
        mode,
        function(err, fd) {
          if (err) {
            if (callback) callback(err);
            return;
          }
          fs22.fchmod(fd, mode, function(err2) {
            fs22.close(fd, function(err22) {
              if (callback) callback(err2 || err22);
            });
          });
        }
      );
    };
    fs22.lchmodSync = function(path2, mode) {
      var fd = fs22.openSync(path2, constants.O_WRONLY | constants.O_SYMLINK, mode);
      var threw = true;
      var ret;
      try {
        ret = fs22.fchmodSync(fd, mode);
        threw = false;
      } finally {
        if (threw) {
          try {
            fs22.closeSync(fd);
          } catch (er) {
          }
        } else {
          fs22.closeSync(fd);
        }
      }
      return ret;
    };
  }
  function patchLutimes(fs22) {
    if (constants.hasOwnProperty("O_SYMLINK") && fs22.futimes) {
      fs22.lutimes = function(path2, at, mt, cb) {
        fs22.open(path2, constants.O_SYMLINK, function(er, fd) {
          if (er) {
            if (cb) cb(er);
            return;
          }
          fs22.futimes(fd, at, mt, function(er2) {
            fs22.close(fd, function(er22) {
              if (cb) cb(er2 || er22);
            });
          });
        });
      };
      fs22.lutimesSync = function(path2, at, mt) {
        var fd = fs22.openSync(path2, constants.O_SYMLINK);
        var ret;
        var threw = true;
        try {
          ret = fs22.futimesSync(fd, at, mt);
          threw = false;
        } finally {
          if (threw) {
            try {
              fs22.closeSync(fd);
            } catch (er) {
            }
          } else {
            fs22.closeSync(fd);
          }
        }
        return ret;
      };
    } else if (fs22.futimes) {
      fs22.lutimes = function(_a, _b, _c, cb) {
        if (cb) process.nextTick(cb);
      };
      fs22.lutimesSync = function() {
      };
    }
  }
  function chmodFix(orig) {
    if (!orig) return orig;
    return function(target, mode, cb) {
      return orig.call(fs2, target, mode, function(er) {
        if (chownErOk(er)) er = null;
        if (cb) cb.apply(this, arguments);
      });
    };
  }
  function chmodFixSync(orig) {
    if (!orig) return orig;
    return function(target, mode) {
      try {
        return orig.call(fs2, target, mode);
      } catch (er) {
        if (!chownErOk(er)) throw er;
      }
    };
  }
  function chownFix(orig) {
    if (!orig) return orig;
    return function(target, uid, gid, cb) {
      return orig.call(fs2, target, uid, gid, function(er) {
        if (chownErOk(er)) er = null;
        if (cb) cb.apply(this, arguments);
      });
    };
  }
  function chownFixSync(orig) {
    if (!orig) return orig;
    return function(target, uid, gid) {
      try {
        return orig.call(fs2, target, uid, gid);
      } catch (er) {
        if (!chownErOk(er)) throw er;
      }
    };
  }
  function statFix(orig) {
    if (!orig) return orig;
    return function(target, options, cb) {
      if (typeof options === "function") {
        cb = options;
        options = null;
      }
      function callback(er, stats) {
        if (stats) {
          if (stats.uid < 0) stats.uid += 4294967296;
          if (stats.gid < 0) stats.gid += 4294967296;
        }
        if (cb) cb.apply(this, arguments);
      }
      return options ? orig.call(fs2, target, options, callback) : orig.call(fs2, target, callback);
    };
  }
  function statFixSync(orig) {
    if (!orig) return orig;
    return function(target, options) {
      var stats = options ? orig.call(fs2, target, options) : orig.call(fs2, target);
      if (stats) {
        if (stats.uid < 0) stats.uid += 4294967296;
        if (stats.gid < 0) stats.gid += 4294967296;
      }
      return stats;
    };
  }
  function chownErOk(er) {
    if (!er)
      return true;
    if (er.code === "ENOSYS")
      return true;
    var nonroot = !process.getuid || process.getuid() !== 0;
    if (nonroot) {
      if (er.code === "EINVAL" || er.code === "EPERM")
        return true;
    }
    return false;
  }
}
var Stream = require$$0$1.Stream;
var legacyStreams = legacy$1;
function legacy$1(fs2) {
  return {
    ReadStream,
    WriteStream
  };
  function ReadStream(path2, options) {
    if (!(this instanceof ReadStream)) return new ReadStream(path2, options);
    Stream.call(this);
    var self2 = this;
    this.path = path2;
    this.fd = null;
    this.readable = true;
    this.paused = false;
    this.flags = "r";
    this.mode = 438;
    this.bufferSize = 64 * 1024;
    options = options || {};
    var keys = Object.keys(options);
    for (var index = 0, length = keys.length; index < length; index++) {
      var key = keys[index];
      this[key] = options[key];
    }
    if (this.encoding) this.setEncoding(this.encoding);
    if (this.start !== void 0) {
      if ("number" !== typeof this.start) {
        throw TypeError("start must be a Number");
      }
      if (this.end === void 0) {
        this.end = Infinity;
      } else if ("number" !== typeof this.end) {
        throw TypeError("end must be a Number");
      }
      if (this.start > this.end) {
        throw new Error("start must be <= end");
      }
      this.pos = this.start;
    }
    if (this.fd !== null) {
      process.nextTick(function() {
        self2._read();
      });
      return;
    }
    fs2.open(this.path, this.flags, this.mode, function(err, fd) {
      if (err) {
        self2.emit("error", err);
        self2.readable = false;
        return;
      }
      self2.fd = fd;
      self2.emit("open", fd);
      self2._read();
    });
  }
  function WriteStream(path2, options) {
    if (!(this instanceof WriteStream)) return new WriteStream(path2, options);
    Stream.call(this);
    this.path = path2;
    this.fd = null;
    this.writable = true;
    this.flags = "w";
    this.encoding = "binary";
    this.mode = 438;
    this.bytesWritten = 0;
    options = options || {};
    var keys = Object.keys(options);
    for (var index = 0, length = keys.length; index < length; index++) {
      var key = keys[index];
      this[key] = options[key];
    }
    if (this.start !== void 0) {
      if ("number" !== typeof this.start) {
        throw TypeError("start must be a Number");
      }
      if (this.start < 0) {
        throw new Error("start must be >= zero");
      }
      this.pos = this.start;
    }
    this.busy = false;
    this._queue = [];
    if (this.fd === null) {
      this._open = fs2.open;
      this._queue.push([this._open, this.path, this.flags, this.mode, void 0]);
      this.flush();
    }
  }
}
var clone_1 = clone$1;
var getPrototypeOf = Object.getPrototypeOf || function(obj) {
  return obj.__proto__;
};
function clone$1(obj) {
  if (obj === null || typeof obj !== "object")
    return obj;
  if (obj instanceof Object)
    var copy2 = { __proto__: getPrototypeOf(obj) };
  else
    var copy2 = /* @__PURE__ */ Object.create(null);
  Object.getOwnPropertyNames(obj).forEach(function(key) {
    Object.defineProperty(copy2, key, Object.getOwnPropertyDescriptor(obj, key));
  });
  return copy2;
}
var fs$h = require$$0$2;
var polyfills = polyfills$1;
var legacy = legacyStreams;
var clone = clone_1;
var util = require$$4;
var gracefulQueue;
var previousSymbol;
if (typeof Symbol === "function" && typeof Symbol.for === "function") {
  gracefulQueue = Symbol.for("graceful-fs.queue");
  previousSymbol = Symbol.for("graceful-fs.previous");
} else {
  gracefulQueue = "___graceful-fs.queue";
  previousSymbol = "___graceful-fs.previous";
}
function noop() {
}
function publishQueue(context, queue2) {
  Object.defineProperty(context, gracefulQueue, {
    get: function() {
      return queue2;
    }
  });
}
var debug = noop;
if (util.debuglog)
  debug = util.debuglog("gfs4");
else if (/\bgfs4\b/i.test(process.env.NODE_DEBUG || ""))
  debug = function() {
    var m = util.format.apply(util, arguments);
    m = "GFS4: " + m.split(/\n/).join("\nGFS4: ");
    console.error(m);
  };
if (!fs$h[gracefulQueue]) {
  var queue = commonjsGlobal[gracefulQueue] || [];
  publishQueue(fs$h, queue);
  fs$h.close = function(fs$close) {
    function close(fd, cb) {
      return fs$close.call(fs$h, fd, function(err) {
        if (!err) {
          resetQueue();
        }
        if (typeof cb === "function")
          cb.apply(this, arguments);
      });
    }
    Object.defineProperty(close, previousSymbol, {
      value: fs$close
    });
    return close;
  }(fs$h.close);
  fs$h.closeSync = function(fs$closeSync) {
    function closeSync(fd) {
      fs$closeSync.apply(fs$h, arguments);
      resetQueue();
    }
    Object.defineProperty(closeSync, previousSymbol, {
      value: fs$closeSync
    });
    return closeSync;
  }(fs$h.closeSync);
  if (/\bgfs4\b/i.test(process.env.NODE_DEBUG || "")) {
    process.on("exit", function() {
      debug(fs$h[gracefulQueue]);
      require$$5.equal(fs$h[gracefulQueue].length, 0);
    });
  }
}
if (!commonjsGlobal[gracefulQueue]) {
  publishQueue(commonjsGlobal, fs$h[gracefulQueue]);
}
var gracefulFs = patch(clone(fs$h));
if (process.env.TEST_GRACEFUL_FS_GLOBAL_PATCH && !fs$h.__patched) {
  gracefulFs = patch(fs$h);
  fs$h.__patched = true;
}
function patch(fs2) {
  polyfills(fs2);
  fs2.gracefulify = patch;
  fs2.createReadStream = createReadStream;
  fs2.createWriteStream = createWriteStream;
  var fs$readFile = fs2.readFile;
  fs2.readFile = readFile2;
  function readFile2(path2, options, cb) {
    if (typeof options === "function")
      cb = options, options = null;
    return go$readFile(path2, options, cb);
    function go$readFile(path22, options2, cb2, startTime) {
      return fs$readFile(path22, options2, function(err) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([go$readFile, [path22, options2, cb2], err, startTime || Date.now(), Date.now()]);
        else {
          if (typeof cb2 === "function")
            cb2.apply(this, arguments);
        }
      });
    }
  }
  var fs$writeFile = fs2.writeFile;
  fs2.writeFile = writeFile2;
  function writeFile2(path2, data, options, cb) {
    if (typeof options === "function")
      cb = options, options = null;
    return go$writeFile(path2, data, options, cb);
    function go$writeFile(path22, data2, options2, cb2, startTime) {
      return fs$writeFile(path22, data2, options2, function(err) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([go$writeFile, [path22, data2, options2, cb2], err, startTime || Date.now(), Date.now()]);
        else {
          if (typeof cb2 === "function")
            cb2.apply(this, arguments);
        }
      });
    }
  }
  var fs$appendFile = fs2.appendFile;
  if (fs$appendFile)
    fs2.appendFile = appendFile;
  function appendFile(path2, data, options, cb) {
    if (typeof options === "function")
      cb = options, options = null;
    return go$appendFile(path2, data, options, cb);
    function go$appendFile(path22, data2, options2, cb2, startTime) {
      return fs$appendFile(path22, data2, options2, function(err) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([go$appendFile, [path22, data2, options2, cb2], err, startTime || Date.now(), Date.now()]);
        else {
          if (typeof cb2 === "function")
            cb2.apply(this, arguments);
        }
      });
    }
  }
  var fs$copyFile = fs2.copyFile;
  if (fs$copyFile)
    fs2.copyFile = copyFile2;
  function copyFile2(src, dest, flags, cb) {
    if (typeof flags === "function") {
      cb = flags;
      flags = 0;
    }
    return go$copyFile(src, dest, flags, cb);
    function go$copyFile(src2, dest2, flags2, cb2, startTime) {
      return fs$copyFile(src2, dest2, flags2, function(err) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([go$copyFile, [src2, dest2, flags2, cb2], err, startTime || Date.now(), Date.now()]);
        else {
          if (typeof cb2 === "function")
            cb2.apply(this, arguments);
        }
      });
    }
  }
  var fs$readdir = fs2.readdir;
  fs2.readdir = readdir;
  var noReaddirOptionVersions = /^v[0-5]\./;
  function readdir(path2, options, cb) {
    if (typeof options === "function")
      cb = options, options = null;
    var go$readdir = noReaddirOptionVersions.test(process.version) ? function go$readdir2(path22, options2, cb2, startTime) {
      return fs$readdir(path22, fs$readdirCallback(
        path22,
        options2,
        cb2,
        startTime
      ));
    } : function go$readdir2(path22, options2, cb2, startTime) {
      return fs$readdir(path22, options2, fs$readdirCallback(
        path22,
        options2,
        cb2,
        startTime
      ));
    };
    return go$readdir(path2, options, cb);
    function fs$readdirCallback(path22, options2, cb2, startTime) {
      return function(err, files) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([
            go$readdir,
            [path22, options2, cb2],
            err,
            startTime || Date.now(),
            Date.now()
          ]);
        else {
          if (files && files.sort)
            files.sort();
          if (typeof cb2 === "function")
            cb2.call(this, err, files);
        }
      };
    }
  }
  if (process.version.substr(0, 4) === "v0.8") {
    var legStreams = legacy(fs2);
    ReadStream = legStreams.ReadStream;
    WriteStream = legStreams.WriteStream;
  }
  var fs$ReadStream = fs2.ReadStream;
  if (fs$ReadStream) {
    ReadStream.prototype = Object.create(fs$ReadStream.prototype);
    ReadStream.prototype.open = ReadStream$open;
  }
  var fs$WriteStream = fs2.WriteStream;
  if (fs$WriteStream) {
    WriteStream.prototype = Object.create(fs$WriteStream.prototype);
    WriteStream.prototype.open = WriteStream$open;
  }
  Object.defineProperty(fs2, "ReadStream", {
    get: function() {
      return ReadStream;
    },
    set: function(val) {
      ReadStream = val;
    },
    enumerable: true,
    configurable: true
  });
  Object.defineProperty(fs2, "WriteStream", {
    get: function() {
      return WriteStream;
    },
    set: function(val) {
      WriteStream = val;
    },
    enumerable: true,
    configurable: true
  });
  var FileReadStream = ReadStream;
  Object.defineProperty(fs2, "FileReadStream", {
    get: function() {
      return FileReadStream;
    },
    set: function(val) {
      FileReadStream = val;
    },
    enumerable: true,
    configurable: true
  });
  var FileWriteStream = WriteStream;
  Object.defineProperty(fs2, "FileWriteStream", {
    get: function() {
      return FileWriteStream;
    },
    set: function(val) {
      FileWriteStream = val;
    },
    enumerable: true,
    configurable: true
  });
  function ReadStream(path2, options) {
    if (this instanceof ReadStream)
      return fs$ReadStream.apply(this, arguments), this;
    else
      return ReadStream.apply(Object.create(ReadStream.prototype), arguments);
  }
  function ReadStream$open() {
    var that = this;
    open(that.path, that.flags, that.mode, function(err, fd) {
      if (err) {
        if (that.autoClose)
          that.destroy();
        that.emit("error", err);
      } else {
        that.fd = fd;
        that.emit("open", fd);
        that.read();
      }
    });
  }
  function WriteStream(path2, options) {
    if (this instanceof WriteStream)
      return fs$WriteStream.apply(this, arguments), this;
    else
      return WriteStream.apply(Object.create(WriteStream.prototype), arguments);
  }
  function WriteStream$open() {
    var that = this;
    open(that.path, that.flags, that.mode, function(err, fd) {
      if (err) {
        that.destroy();
        that.emit("error", err);
      } else {
        that.fd = fd;
        that.emit("open", fd);
      }
    });
  }
  function createReadStream(path2, options) {
    return new fs2.ReadStream(path2, options);
  }
  function createWriteStream(path2, options) {
    return new fs2.WriteStream(path2, options);
  }
  var fs$open = fs2.open;
  fs2.open = open;
  function open(path2, flags, mode, cb) {
    if (typeof mode === "function")
      cb = mode, mode = null;
    return go$open(path2, flags, mode, cb);
    function go$open(path22, flags2, mode2, cb2, startTime) {
      return fs$open(path22, flags2, mode2, function(err, fd) {
        if (err && (err.code === "EMFILE" || err.code === "ENFILE"))
          enqueue([go$open, [path22, flags2, mode2, cb2], err, startTime || Date.now(), Date.now()]);
        else {
          if (typeof cb2 === "function")
            cb2.apply(this, arguments);
        }
      });
    }
  }
  return fs2;
}
function enqueue(elem) {
  debug("ENQUEUE", elem[0].name, elem[1]);
  fs$h[gracefulQueue].push(elem);
  retry();
}
var retryTimer;
function resetQueue() {
  var now = Date.now();
  for (var i = 0; i < fs$h[gracefulQueue].length; ++i) {
    if (fs$h[gracefulQueue][i].length > 2) {
      fs$h[gracefulQueue][i][3] = now;
      fs$h[gracefulQueue][i][4] = now;
    }
  }
  retry();
}
function retry() {
  clearTimeout(retryTimer);
  retryTimer = void 0;
  if (fs$h[gracefulQueue].length === 0)
    return;
  var elem = fs$h[gracefulQueue].shift();
  var fn = elem[0];
  var args = elem[1];
  var err = elem[2];
  var startTime = elem[3];
  var lastTime = elem[4];
  if (startTime === void 0) {
    debug("RETRY", fn.name, args);
    fn.apply(null, args);
  } else if (Date.now() - startTime >= 6e4) {
    debug("TIMEOUT", fn.name, args);
    var cb = args.pop();
    if (typeof cb === "function")
      cb.call(null, err);
  } else {
    var sinceAttempt = Date.now() - lastTime;
    var sinceStart = Math.max(lastTime - startTime, 1);
    var desiredDelay = Math.min(sinceStart * 1.2, 100);
    if (sinceAttempt >= desiredDelay) {
      debug("RETRY", fn.name, args);
      fn.apply(null, args.concat([startTime]));
    } else {
      fs$h[gracefulQueue].push(elem);
    }
  }
  if (retryTimer === void 0) {
    retryTimer = setTimeout(retry, 0);
  }
}
(function(exports) {
  const u2 = universalify$1.fromCallback;
  const fs2 = gracefulFs;
  const api = [
    "access",
    "appendFile",
    "chmod",
    "chown",
    "close",
    "copyFile",
    "cp",
    "fchmod",
    "fchown",
    "fdatasync",
    "fstat",
    "fsync",
    "ftruncate",
    "futimes",
    "glob",
    "lchmod",
    "lchown",
    "lutimes",
    "link",
    "lstat",
    "mkdir",
    "mkdtemp",
    "open",
    "opendir",
    "readdir",
    "readFile",
    "readlink",
    "realpath",
    "rename",
    "rm",
    "rmdir",
    "stat",
    "statfs",
    "symlink",
    "truncate",
    "unlink",
    "utimes",
    "writeFile"
  ].filter((key) => {
    return typeof fs2[key] === "function";
  });
  Object.assign(exports, fs2);
  api.forEach((method) => {
    exports[method] = u2(fs2[method]);
  });
  exports.exists = function(filename, callback) {
    if (typeof callback === "function") {
      return fs2.exists(filename, callback);
    }
    return new Promise((resolve) => {
      return fs2.exists(filename, resolve);
    });
  };
  exports.read = function(fd, buffer, offset, length, position, callback) {
    if (typeof callback === "function") {
      return fs2.read(fd, buffer, offset, length, position, callback);
    }
    return new Promise((resolve, reject) => {
      fs2.read(fd, buffer, offset, length, position, (err, bytesRead, buffer2) => {
        if (err) return reject(err);
        resolve({ bytesRead, buffer: buffer2 });
      });
    });
  };
  exports.write = function(fd, buffer, ...args) {
    if (typeof args[args.length - 1] === "function") {
      return fs2.write(fd, buffer, ...args);
    }
    return new Promise((resolve, reject) => {
      fs2.write(fd, buffer, ...args, (err, bytesWritten, buffer2) => {
        if (err) return reject(err);
        resolve({ bytesWritten, buffer: buffer2 });
      });
    });
  };
  exports.readv = function(fd, buffers, ...args) {
    if (typeof args[args.length - 1] === "function") {
      return fs2.readv(fd, buffers, ...args);
    }
    return new Promise((resolve, reject) => {
      fs2.readv(fd, buffers, ...args, (err, bytesRead, buffers2) => {
        if (err) return reject(err);
        resolve({ bytesRead, buffers: buffers2 });
      });
    });
  };
  exports.writev = function(fd, buffers, ...args) {
    if (typeof args[args.length - 1] === "function") {
      return fs2.writev(fd, buffers, ...args);
    }
    return new Promise((resolve, reject) => {
      fs2.writev(fd, buffers, ...args, (err, bytesWritten, buffers2) => {
        if (err) return reject(err);
        resolve({ bytesWritten, buffers: buffers2 });
      });
    });
  };
  if (typeof fs2.realpath.native === "function") {
    exports.realpath.native = u2(fs2.realpath.native);
  } else {
    process.emitWarning(
      "fs.realpath.native is not a function. Is fs being monkey-patched?",
      "Warning",
      "fs-extra-WARN0003"
    );
  }
})(fs$i);
var makeDir$1 = {};
var utils$1 = {};
const path$b = require$$1;
utils$1.checkPath = function checkPath(pth) {
  if (process.platform === "win32") {
    const pathHasInvalidWinCharacters = /[<>:"|?*]/.test(pth.replace(path$b.parse(pth).root, ""));
    if (pathHasInvalidWinCharacters) {
      const error = new Error(`Path contains invalid characters: ${pth}`);
      error.code = "EINVAL";
      throw error;
    }
  }
};
const fs$g = fs$i;
const { checkPath: checkPath2 } = utils$1;
const getMode = (options) => {
  const defaults = { mode: 511 };
  if (typeof options === "number") return options;
  return { ...defaults, ...options }.mode;
};
makeDir$1.makeDir = async (dir, options) => {
  checkPath2(dir);
  return fs$g.mkdir(dir, {
    mode: getMode(options),
    recursive: true
  });
};
makeDir$1.makeDirSync = (dir, options) => {
  checkPath2(dir);
  return fs$g.mkdirSync(dir, {
    mode: getMode(options),
    recursive: true
  });
};
const u$e = universalify$1.fromPromise;
const { makeDir: _makeDir, makeDirSync } = makeDir$1;
const makeDir = u$e(_makeDir);
var mkdirs$2 = {
  mkdirs: makeDir,
  mkdirsSync: makeDirSync,
  // alias
  mkdirp: makeDir,
  mkdirpSync: makeDirSync,
  ensureDir: makeDir,
  ensureDirSync: makeDirSync
};
const u$d = universalify$1.fromPromise;
const fs$f = fs$i;
function pathExists$6(path2) {
  return fs$f.access(path2).then(() => true).catch(() => false);
}
var pathExists_1 = {
  pathExists: u$d(pathExists$6),
  pathExistsSync: fs$f.existsSync
};
const fs$e = fs$i;
const u$c = universalify$1.fromPromise;
async function utimesMillis$1(path2, atime, mtime) {
  const fd = await fs$e.open(path2, "r+");
  let error = null;
  try {
    await fs$e.futimes(fd, atime, mtime);
  } catch (futimesErr) {
    error = futimesErr;
  } finally {
    try {
      await fs$e.close(fd);
    } catch (closeErr) {
      if (!error) error = closeErr;
    }
  }
  if (error) {
    throw error;
  }
}
function utimesMillisSync$1(path2, atime, mtime) {
  const fd = fs$e.openSync(path2, "r+");
  let error = null;
  try {
    fs$e.futimesSync(fd, atime, mtime);
  } catch (futimesErr) {
    error = futimesErr;
  } finally {
    try {
      fs$e.closeSync(fd);
    } catch (closeErr) {
      if (!error) error = closeErr;
    }
  }
  if (error) {
    throw error;
  }
}
var utimes = {
  utimesMillis: u$c(utimesMillis$1),
  utimesMillisSync: utimesMillisSync$1
};
const fs$d = fs$i;
const path$a = require$$1;
const u$b = universalify$1.fromPromise;
function getStats$1(src, dest, opts) {
  const statFunc = opts.dereference ? (file2) => fs$d.stat(file2, { bigint: true }) : (file2) => fs$d.lstat(file2, { bigint: true });
  return Promise.all([
    statFunc(src),
    statFunc(dest).catch((err) => {
      if (err.code === "ENOENT") return null;
      throw err;
    })
  ]).then(([srcStat, destStat]) => ({ srcStat, destStat }));
}
function getStatsSync(src, dest, opts) {
  let destStat;
  const statFunc = opts.dereference ? (file2) => fs$d.statSync(file2, { bigint: true }) : (file2) => fs$d.lstatSync(file2, { bigint: true });
  const srcStat = statFunc(src);
  try {
    destStat = statFunc(dest);
  } catch (err) {
    if (err.code === "ENOENT") return { srcStat, destStat: null };
    throw err;
  }
  return { srcStat, destStat };
}
async function checkPaths(src, dest, funcName, opts) {
  const { srcStat, destStat } = await getStats$1(src, dest, opts);
  if (destStat) {
    if (areIdentical$2(srcStat, destStat)) {
      const srcBaseName = path$a.basename(src);
      const destBaseName = path$a.basename(dest);
      if (funcName === "move" && srcBaseName !== destBaseName && srcBaseName.toLowerCase() === destBaseName.toLowerCase()) {
        return { srcStat, destStat, isChangingCase: true };
      }
      throw new Error("Source and destination must not be the same.");
    }
    if (srcStat.isDirectory() && !destStat.isDirectory()) {
      throw new Error(`Cannot overwrite non-directory '${dest}' with directory '${src}'.`);
    }
    if (!srcStat.isDirectory() && destStat.isDirectory()) {
      throw new Error(`Cannot overwrite directory '${dest}' with non-directory '${src}'.`);
    }
  }
  if (srcStat.isDirectory() && isSrcSubdir(src, dest)) {
    throw new Error(errMsg(src, dest, funcName));
  }
  return { srcStat, destStat };
}
function checkPathsSync(src, dest, funcName, opts) {
  const { srcStat, destStat } = getStatsSync(src, dest, opts);
  if (destStat) {
    if (areIdentical$2(srcStat, destStat)) {
      const srcBaseName = path$a.basename(src);
      const destBaseName = path$a.basename(dest);
      if (funcName === "move" && srcBaseName !== destBaseName && srcBaseName.toLowerCase() === destBaseName.toLowerCase()) {
        return { srcStat, destStat, isChangingCase: true };
      }
      throw new Error("Source and destination must not be the same.");
    }
    if (srcStat.isDirectory() && !destStat.isDirectory()) {
      throw new Error(`Cannot overwrite non-directory '${dest}' with directory '${src}'.`);
    }
    if (!srcStat.isDirectory() && destStat.isDirectory()) {
      throw new Error(`Cannot overwrite directory '${dest}' with non-directory '${src}'.`);
    }
  }
  if (srcStat.isDirectory() && isSrcSubdir(src, dest)) {
    throw new Error(errMsg(src, dest, funcName));
  }
  return { srcStat, destStat };
}
async function checkParentPaths(src, srcStat, dest, funcName) {
  const srcParent = path$a.resolve(path$a.dirname(src));
  const destParent = path$a.resolve(path$a.dirname(dest));
  if (destParent === srcParent || destParent === path$a.parse(destParent).root) return;
  let destStat;
  try {
    destStat = await fs$d.stat(destParent, { bigint: true });
  } catch (err) {
    if (err.code === "ENOENT") return checkParentPaths(src, srcStat, destParent, funcName);
    throw err;
  }
  if (areIdentical$2(srcStat, destStat)) {
    throw new Error(errMsg(src, dest, funcName));
  }
  return checkParentPaths(src, srcStat, destParent, funcName);
}
function checkParentPathsSync(src, srcStat, dest, funcName) {
  const srcParent = path$a.resolve(path$a.dirname(src));
  const destParent = path$a.resolve(path$a.dirname(dest));
  if (destParent === srcParent || destParent === path$a.parse(destParent).root) return;
  let destStat;
  try {
    destStat = fs$d.statSync(destParent, { bigint: true });
  } catch (err) {
    if (err.code === "ENOENT") return checkParentPathsSync(src, srcStat, destParent, funcName);
    throw err;
  }
  if (areIdentical$2(srcStat, destStat)) {
    throw new Error(errMsg(src, dest, funcName));
  }
  return checkParentPathsSync(src, srcStat, destParent, funcName);
}
function areIdentical$2(srcStat, destStat) {
  return destStat.ino !== void 0 && destStat.dev !== void 0 && destStat.ino === srcStat.ino && destStat.dev === srcStat.dev;
}
function isSrcSubdir(src, dest) {
  const srcArr = path$a.resolve(src).split(path$a.sep).filter((i) => i);
  const destArr = path$a.resolve(dest).split(path$a.sep).filter((i) => i);
  return srcArr.every((cur, i) => destArr[i] === cur);
}
function errMsg(src, dest, funcName) {
  return `Cannot ${funcName} '${src}' to a subdirectory of itself, '${dest}'.`;
}
var stat$4 = {
  // checkPaths
  checkPaths: u$b(checkPaths),
  checkPathsSync,
  // checkParent
  checkParentPaths: u$b(checkParentPaths),
  checkParentPathsSync,
  // Misc
  isSrcSubdir,
  areIdentical: areIdentical$2
};
async function asyncIteratorConcurrentProcess$1(iterator, fn) {
  const promises = [];
  for await (const item of iterator) {
    promises.push(
      fn(item).then(
        () => null,
        (err) => err ?? new Error("unknown error")
      )
    );
  }
  await Promise.all(
    promises.map(
      (promise) => promise.then((possibleErr) => {
        if (possibleErr !== null) throw possibleErr;
      })
    )
  );
}
var async = {
  asyncIteratorConcurrentProcess: asyncIteratorConcurrentProcess$1
};
const fs$c = fs$i;
const path$9 = require$$1;
const { mkdirs: mkdirs$1 } = mkdirs$2;
const { pathExists: pathExists$5 } = pathExists_1;
const { utimesMillis } = utimes;
const stat$3 = stat$4;
const { asyncIteratorConcurrentProcess } = async;
async function copy$2(src, dest, opts = {}) {
  if (typeof opts === "function") {
    opts = { filter: opts };
  }
  opts.clobber = "clobber" in opts ? !!opts.clobber : true;
  opts.overwrite = "overwrite" in opts ? !!opts.overwrite : opts.clobber;
  if (opts.preserveTimestamps && process.arch === "ia32") {
    process.emitWarning(
      "Using the preserveTimestamps option in 32-bit node is not recommended;\n\n	see https://github.com/jprichardson/node-fs-extra/issues/269",
      "Warning",
      "fs-extra-WARN0001"
    );
  }
  const { srcStat, destStat } = await stat$3.checkPaths(src, dest, "copy", opts);
  await stat$3.checkParentPaths(src, srcStat, dest, "copy");
  const include = await runFilter(src, dest, opts);
  if (!include) return;
  const destParent = path$9.dirname(dest);
  const dirExists = await pathExists$5(destParent);
  if (!dirExists) {
    await mkdirs$1(destParent);
  }
  await getStatsAndPerformCopy(destStat, src, dest, opts);
}
async function runFilter(src, dest, opts) {
  if (!opts.filter) return true;
  return opts.filter(src, dest);
}
async function getStatsAndPerformCopy(destStat, src, dest, opts) {
  const statFn = opts.dereference ? fs$c.stat : fs$c.lstat;
  const srcStat = await statFn(src);
  if (srcStat.isDirectory()) return onDir$1(srcStat, destStat, src, dest, opts);
  if (srcStat.isFile() || srcStat.isCharacterDevice() || srcStat.isBlockDevice()) return onFile$1(srcStat, destStat, src, dest, opts);
  if (srcStat.isSymbolicLink()) return onLink$1(destStat, src, dest, opts);
  if (srcStat.isSocket()) throw new Error(`Cannot copy a socket file: ${src}`);
  if (srcStat.isFIFO()) throw new Error(`Cannot copy a FIFO pipe: ${src}`);
  throw new Error(`Unknown file: ${src}`);
}
async function onFile$1(srcStat, destStat, src, dest, opts) {
  if (!destStat) return copyFile$1(srcStat, src, dest, opts);
  if (opts.overwrite) {
    await fs$c.unlink(dest);
    return copyFile$1(srcStat, src, dest, opts);
  }
  if (opts.errorOnExist) {
    throw new Error(`'${dest}' already exists`);
  }
}
async function copyFile$1(srcStat, src, dest, opts) {
  await fs$c.copyFile(src, dest);
  if (opts.preserveTimestamps) {
    if (fileIsNotWritable$1(srcStat.mode)) {
      await makeFileWritable$1(dest, srcStat.mode);
    }
    const updatedSrcStat = await fs$c.stat(src);
    await utimesMillis(dest, updatedSrcStat.atime, updatedSrcStat.mtime);
  }
  return fs$c.chmod(dest, srcStat.mode);
}
function fileIsNotWritable$1(srcMode) {
  return (srcMode & 128) === 0;
}
function makeFileWritable$1(dest, srcMode) {
  return fs$c.chmod(dest, srcMode | 128);
}
async function onDir$1(srcStat, destStat, src, dest, opts) {
  if (!destStat) {
    await fs$c.mkdir(dest);
  }
  await asyncIteratorConcurrentProcess(await fs$c.opendir(src), async (item) => {
    const srcItem = path$9.join(src, item.name);
    const destItem = path$9.join(dest, item.name);
    const include = await runFilter(srcItem, destItem, opts);
    if (include) {
      const { destStat: destStat2 } = await stat$3.checkPaths(srcItem, destItem, "copy", opts);
      await getStatsAndPerformCopy(destStat2, srcItem, destItem, opts);
    }
  });
  if (!destStat) {
    await fs$c.chmod(dest, srcStat.mode);
  }
}
async function onLink$1(destStat, src, dest, opts) {
  let resolvedSrc = await fs$c.readlink(src);
  if (opts.dereference) {
    resolvedSrc = path$9.resolve(process.cwd(), resolvedSrc);
  }
  if (!destStat) {
    return fs$c.symlink(resolvedSrc, dest);
  }
  let resolvedDest = null;
  try {
    resolvedDest = await fs$c.readlink(dest);
  } catch (e) {
    if (e.code === "EINVAL" || e.code === "UNKNOWN") return fs$c.symlink(resolvedSrc, dest);
    throw e;
  }
  if (opts.dereference) {
    resolvedDest = path$9.resolve(process.cwd(), resolvedDest);
  }
  if (resolvedSrc !== resolvedDest) {
    if (stat$3.isSrcSubdir(resolvedSrc, resolvedDest)) {
      throw new Error(`Cannot copy '${resolvedSrc}' to a subdirectory of itself, '${resolvedDest}'.`);
    }
    if (stat$3.isSrcSubdir(resolvedDest, resolvedSrc)) {
      throw new Error(`Cannot overwrite '${resolvedDest}' with '${resolvedSrc}'.`);
    }
  }
  await fs$c.unlink(dest);
  return fs$c.symlink(resolvedSrc, dest);
}
var copy_1 = copy$2;
const fs$b = gracefulFs;
const path$8 = require$$1;
const mkdirsSync$1 = mkdirs$2.mkdirsSync;
const utimesMillisSync = utimes.utimesMillisSync;
const stat$2 = stat$4;
function copySync$1(src, dest, opts) {
  if (typeof opts === "function") {
    opts = { filter: opts };
  }
  opts = opts || {};
  opts.clobber = "clobber" in opts ? !!opts.clobber : true;
  opts.overwrite = "overwrite" in opts ? !!opts.overwrite : opts.clobber;
  if (opts.preserveTimestamps && process.arch === "ia32") {
    process.emitWarning(
      "Using the preserveTimestamps option in 32-bit node is not recommended;\n\n	see https://github.com/jprichardson/node-fs-extra/issues/269",
      "Warning",
      "fs-extra-WARN0002"
    );
  }
  const { srcStat, destStat } = stat$2.checkPathsSync(src, dest, "copy", opts);
  stat$2.checkParentPathsSync(src, srcStat, dest, "copy");
  if (opts.filter && !opts.filter(src, dest)) return;
  const destParent = path$8.dirname(dest);
  if (!fs$b.existsSync(destParent)) mkdirsSync$1(destParent);
  return getStats(destStat, src, dest, opts);
}
function getStats(destStat, src, dest, opts) {
  const statSync = opts.dereference ? fs$b.statSync : fs$b.lstatSync;
  const srcStat = statSync(src);
  if (srcStat.isDirectory()) return onDir(srcStat, destStat, src, dest, opts);
  else if (srcStat.isFile() || srcStat.isCharacterDevice() || srcStat.isBlockDevice()) return onFile(srcStat, destStat, src, dest, opts);
  else if (srcStat.isSymbolicLink()) return onLink(destStat, src, dest, opts);
  else if (srcStat.isSocket()) throw new Error(`Cannot copy a socket file: ${src}`);
  else if (srcStat.isFIFO()) throw new Error(`Cannot copy a FIFO pipe: ${src}`);
  throw new Error(`Unknown file: ${src}`);
}
function onFile(srcStat, destStat, src, dest, opts) {
  if (!destStat) return copyFile(srcStat, src, dest, opts);
  return mayCopyFile(srcStat, src, dest, opts);
}
function mayCopyFile(srcStat, src, dest, opts) {
  if (opts.overwrite) {
    fs$b.unlinkSync(dest);
    return copyFile(srcStat, src, dest, opts);
  } else if (opts.errorOnExist) {
    throw new Error(`'${dest}' already exists`);
  }
}
function copyFile(srcStat, src, dest, opts) {
  fs$b.copyFileSync(src, dest);
  if (opts.preserveTimestamps) handleTimestamps(srcStat.mode, src, dest);
  return setDestMode(dest, srcStat.mode);
}
function handleTimestamps(srcMode, src, dest) {
  if (fileIsNotWritable(srcMode)) makeFileWritable(dest, srcMode);
  return setDestTimestamps(src, dest);
}
function fileIsNotWritable(srcMode) {
  return (srcMode & 128) === 0;
}
function makeFileWritable(dest, srcMode) {
  return setDestMode(dest, srcMode | 128);
}
function setDestMode(dest, srcMode) {
  return fs$b.chmodSync(dest, srcMode);
}
function setDestTimestamps(src, dest) {
  const updatedSrcStat = fs$b.statSync(src);
  return utimesMillisSync(dest, updatedSrcStat.atime, updatedSrcStat.mtime);
}
function onDir(srcStat, destStat, src, dest, opts) {
  if (!destStat) return mkDirAndCopy(srcStat.mode, src, dest, opts);
  return copyDir(src, dest, opts);
}
function mkDirAndCopy(srcMode, src, dest, opts) {
  fs$b.mkdirSync(dest);
  copyDir(src, dest, opts);
  return setDestMode(dest, srcMode);
}
function copyDir(src, dest, opts) {
  const dir = fs$b.opendirSync(src);
  try {
    let dirent;
    while ((dirent = dir.readSync()) !== null) {
      copyDirItem(dirent.name, src, dest, opts);
    }
  } finally {
    dir.closeSync();
  }
}
function copyDirItem(item, src, dest, opts) {
  const srcItem = path$8.join(src, item);
  const destItem = path$8.join(dest, item);
  if (opts.filter && !opts.filter(srcItem, destItem)) return;
  const { destStat } = stat$2.checkPathsSync(srcItem, destItem, "copy", opts);
  return getStats(destStat, srcItem, destItem, opts);
}
function onLink(destStat, src, dest, opts) {
  let resolvedSrc = fs$b.readlinkSync(src);
  if (opts.dereference) {
    resolvedSrc = path$8.resolve(process.cwd(), resolvedSrc);
  }
  if (!destStat) {
    return fs$b.symlinkSync(resolvedSrc, dest);
  } else {
    let resolvedDest;
    try {
      resolvedDest = fs$b.readlinkSync(dest);
    } catch (err) {
      if (err.code === "EINVAL" || err.code === "UNKNOWN") return fs$b.symlinkSync(resolvedSrc, dest);
      throw err;
    }
    if (opts.dereference) {
      resolvedDest = path$8.resolve(process.cwd(), resolvedDest);
    }
    if (resolvedSrc !== resolvedDest) {
      if (stat$2.isSrcSubdir(resolvedSrc, resolvedDest)) {
        throw new Error(`Cannot copy '${resolvedSrc}' to a subdirectory of itself, '${resolvedDest}'.`);
      }
      if (stat$2.isSrcSubdir(resolvedDest, resolvedSrc)) {
        throw new Error(`Cannot overwrite '${resolvedDest}' with '${resolvedSrc}'.`);
      }
    }
    return copyLink(resolvedSrc, dest);
  }
}
function copyLink(resolvedSrc, dest) {
  fs$b.unlinkSync(dest);
  return fs$b.symlinkSync(resolvedSrc, dest);
}
var copySync_1 = copySync$1;
const u$a = universalify$1.fromPromise;
var copy$1 = {
  copy: u$a(copy_1),
  copySync: copySync_1
};
const fs$a = gracefulFs;
const u$9 = universalify$1.fromCallback;
function remove$2(path2, callback) {
  fs$a.rm(path2, { recursive: true, force: true }, callback);
}
function removeSync$1(path2) {
  fs$a.rmSync(path2, { recursive: true, force: true });
}
var remove_1 = {
  remove: u$9(remove$2),
  removeSync: removeSync$1
};
const u$8 = universalify$1.fromPromise;
const fs$9 = fs$i;
const path$7 = require$$1;
const mkdir$3 = mkdirs$2;
const remove$1 = remove_1;
const emptyDir = u$8(async function emptyDir2(dir) {
  let items;
  try {
    items = await fs$9.readdir(dir);
  } catch {
    return mkdir$3.mkdirs(dir);
  }
  return Promise.all(items.map((item) => remove$1.remove(path$7.join(dir, item))));
});
function emptyDirSync(dir) {
  let items;
  try {
    items = fs$9.readdirSync(dir);
  } catch {
    return mkdir$3.mkdirsSync(dir);
  }
  items.forEach((item) => {
    item = path$7.join(dir, item);
    remove$1.removeSync(item);
  });
}
var empty = {
  emptyDirSync,
  emptydirSync: emptyDirSync,
  emptyDir,
  emptydir: emptyDir
};
const u$7 = universalify$1.fromPromise;
const path$6 = require$$1;
const fs$8 = fs$i;
const mkdir$2 = mkdirs$2;
async function createFile$1(file2) {
  let stats;
  try {
    stats = await fs$8.stat(file2);
  } catch {
  }
  if (stats && stats.isFile()) return;
  const dir = path$6.dirname(file2);
  let dirStats = null;
  try {
    dirStats = await fs$8.stat(dir);
  } catch (err) {
    if (err.code === "ENOENT") {
      await mkdir$2.mkdirs(dir);
      await fs$8.writeFile(file2, "");
      return;
    } else {
      throw err;
    }
  }
  if (dirStats.isDirectory()) {
    await fs$8.writeFile(file2, "");
  } else {
    await fs$8.readdir(dir);
  }
}
function createFileSync$1(file2) {
  let stats;
  try {
    stats = fs$8.statSync(file2);
  } catch {
  }
  if (stats && stats.isFile()) return;
  const dir = path$6.dirname(file2);
  try {
    if (!fs$8.statSync(dir).isDirectory()) {
      fs$8.readdirSync(dir);
    }
  } catch (err) {
    if (err && err.code === "ENOENT") mkdir$2.mkdirsSync(dir);
    else throw err;
  }
  fs$8.writeFileSync(file2, "");
}
var file = {
  createFile: u$7(createFile$1),
  createFileSync: createFileSync$1
};
const u$6 = universalify$1.fromPromise;
const path$5 = require$$1;
const fs$7 = fs$i;
const mkdir$1 = mkdirs$2;
const { pathExists: pathExists$4 } = pathExists_1;
const { areIdentical: areIdentical$1 } = stat$4;
async function createLink$1(srcpath, dstpath) {
  let dstStat;
  try {
    dstStat = await fs$7.lstat(dstpath, { bigint: true });
  } catch {
  }
  let srcStat;
  try {
    srcStat = await fs$7.lstat(srcpath, { bigint: true });
  } catch (err) {
    err.message = err.message.replace("lstat", "ensureLink");
    throw err;
  }
  if (dstStat && areIdentical$1(srcStat, dstStat)) return;
  const dir = path$5.dirname(dstpath);
  const dirExists = await pathExists$4(dir);
  if (!dirExists) {
    await mkdir$1.mkdirs(dir);
  }
  await fs$7.link(srcpath, dstpath);
}
function createLinkSync$1(srcpath, dstpath) {
  let dstStat;
  try {
    dstStat = fs$7.lstatSync(dstpath, { bigint: true });
  } catch {
  }
  try {
    const srcStat = fs$7.lstatSync(srcpath, { bigint: true });
    if (dstStat && areIdentical$1(srcStat, dstStat)) return;
  } catch (err) {
    err.message = err.message.replace("lstat", "ensureLink");
    throw err;
  }
  const dir = path$5.dirname(dstpath);
  const dirExists = fs$7.existsSync(dir);
  if (dirExists) return fs$7.linkSync(srcpath, dstpath);
  mkdir$1.mkdirsSync(dir);
  return fs$7.linkSync(srcpath, dstpath);
}
var link = {
  createLink: u$6(createLink$1),
  createLinkSync: createLinkSync$1
};
const path$4 = require$$1;
const fs$6 = fs$i;
const { pathExists: pathExists$3 } = pathExists_1;
const u$5 = universalify$1.fromPromise;
async function symlinkPaths$1(srcpath, dstpath) {
  if (path$4.isAbsolute(srcpath)) {
    try {
      await fs$6.lstat(srcpath);
    } catch (err) {
      err.message = err.message.replace("lstat", "ensureSymlink");
      throw err;
    }
    return {
      toCwd: srcpath,
      toDst: srcpath
    };
  }
  const dstdir = path$4.dirname(dstpath);
  const relativeToDst = path$4.join(dstdir, srcpath);
  const exists = await pathExists$3(relativeToDst);
  if (exists) {
    return {
      toCwd: relativeToDst,
      toDst: srcpath
    };
  }
  try {
    await fs$6.lstat(srcpath);
  } catch (err) {
    err.message = err.message.replace("lstat", "ensureSymlink");
    throw err;
  }
  return {
    toCwd: srcpath,
    toDst: path$4.relative(dstdir, srcpath)
  };
}
function symlinkPathsSync$1(srcpath, dstpath) {
  if (path$4.isAbsolute(srcpath)) {
    const exists2 = fs$6.existsSync(srcpath);
    if (!exists2) throw new Error("absolute srcpath does not exist");
    return {
      toCwd: srcpath,
      toDst: srcpath
    };
  }
  const dstdir = path$4.dirname(dstpath);
  const relativeToDst = path$4.join(dstdir, srcpath);
  const exists = fs$6.existsSync(relativeToDst);
  if (exists) {
    return {
      toCwd: relativeToDst,
      toDst: srcpath
    };
  }
  const srcExists = fs$6.existsSync(srcpath);
  if (!srcExists) throw new Error("relative srcpath does not exist");
  return {
    toCwd: srcpath,
    toDst: path$4.relative(dstdir, srcpath)
  };
}
var symlinkPaths_1 = {
  symlinkPaths: u$5(symlinkPaths$1),
  symlinkPathsSync: symlinkPathsSync$1
};
const fs$5 = fs$i;
const u$4 = universalify$1.fromPromise;
async function symlinkType$1(srcpath, type) {
  if (type) return type;
  let stats;
  try {
    stats = await fs$5.lstat(srcpath);
  } catch {
    return "file";
  }
  return stats && stats.isDirectory() ? "dir" : "file";
}
function symlinkTypeSync$1(srcpath, type) {
  if (type) return type;
  let stats;
  try {
    stats = fs$5.lstatSync(srcpath);
  } catch {
    return "file";
  }
  return stats && stats.isDirectory() ? "dir" : "file";
}
var symlinkType_1 = {
  symlinkType: u$4(symlinkType$1),
  symlinkTypeSync: symlinkTypeSync$1
};
const u$3 = universalify$1.fromPromise;
const path$3 = require$$1;
const fs$4 = fs$i;
const { mkdirs, mkdirsSync } = mkdirs$2;
const { symlinkPaths, symlinkPathsSync } = symlinkPaths_1;
const { symlinkType, symlinkTypeSync } = symlinkType_1;
const { pathExists: pathExists$2 } = pathExists_1;
const { areIdentical } = stat$4;
async function createSymlink$1(srcpath, dstpath, type) {
  let stats;
  try {
    stats = await fs$4.lstat(dstpath);
  } catch {
  }
  if (stats && stats.isSymbolicLink()) {
    let srcStat;
    if (path$3.isAbsolute(srcpath)) {
      srcStat = await fs$4.stat(srcpath, { bigint: true });
    } else {
      const dstdir = path$3.dirname(dstpath);
      const relativeToDst = path$3.join(dstdir, srcpath);
      try {
        srcStat = await fs$4.stat(relativeToDst, { bigint: true });
      } catch {
        srcStat = await fs$4.stat(srcpath, { bigint: true });
      }
    }
    let dstStat;
    try {
      dstStat = await fs$4.stat(dstpath, { bigint: true });
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
    if (dstStat && areIdentical(srcStat, dstStat)) return;
  }
  const relative = await symlinkPaths(srcpath, dstpath);
  srcpath = relative.toDst;
  const toType = await symlinkType(relative.toCwd, type);
  const dir = path$3.dirname(dstpath);
  if (!await pathExists$2(dir)) {
    await mkdirs(dir);
  }
  return fs$4.symlink(srcpath, dstpath, toType);
}
function createSymlinkSync$1(srcpath, dstpath, type) {
  let stats;
  try {
    stats = fs$4.lstatSync(dstpath);
  } catch {
  }
  if (stats && stats.isSymbolicLink()) {
    let srcStat;
    if (path$3.isAbsolute(srcpath)) {
      srcStat = fs$4.statSync(srcpath, { bigint: true });
    } else {
      const dstdir = path$3.dirname(dstpath);
      const relativeToDst = path$3.join(dstdir, srcpath);
      try {
        srcStat = fs$4.statSync(relativeToDst, { bigint: true });
      } catch {
        srcStat = fs$4.statSync(srcpath, { bigint: true });
      }
    }
    let dstStat;
    try {
      dstStat = fs$4.statSync(dstpath, { bigint: true });
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
    }
    if (dstStat && areIdentical(srcStat, dstStat)) return;
  }
  const relative = symlinkPathsSync(srcpath, dstpath);
  srcpath = relative.toDst;
  type = symlinkTypeSync(relative.toCwd, type);
  const dir = path$3.dirname(dstpath);
  const exists = fs$4.existsSync(dir);
  if (exists) return fs$4.symlinkSync(srcpath, dstpath, type);
  mkdirsSync(dir);
  return fs$4.symlinkSync(srcpath, dstpath, type);
}
var symlink = {
  createSymlink: u$3(createSymlink$1),
  createSymlinkSync: createSymlinkSync$1
};
const { createFile, createFileSync } = file;
const { createLink, createLinkSync } = link;
const { createSymlink, createSymlinkSync } = symlink;
var ensure = {
  // file
  createFile,
  createFileSync,
  ensureFile: createFile,
  ensureFileSync: createFileSync,
  // link
  createLink,
  createLinkSync,
  ensureLink: createLink,
  ensureLinkSync: createLinkSync,
  // symlink
  createSymlink,
  createSymlinkSync,
  ensureSymlink: createSymlink,
  ensureSymlinkSync: createSymlinkSync
};
function stringify$3(obj, { EOL = "\n", finalEOL = true, replacer = null, spaces } = {}) {
  const EOF = finalEOL ? EOL : "";
  const str = JSON.stringify(obj, replacer, spaces);
  if (str === void 0) {
    throw new TypeError(`Converting ${typeof obj} value to JSON is not supported`);
  }
  return str.replace(/\n/g, EOL) + EOF;
}
function stripBom$1(content) {
  if (Buffer.isBuffer(content)) content = content.toString("utf8");
  return content.replace(/^\uFEFF/, "");
}
var utils = { stringify: stringify$3, stripBom: stripBom$1 };
let _fs;
try {
  _fs = gracefulFs;
} catch (_) {
  _fs = require$$0$2;
}
const universalify = universalify$1;
const { stringify: stringify$2, stripBom } = utils;
async function _readFile(file2, options = {}) {
  if (typeof options === "string") {
    options = { encoding: options };
  }
  const fs2 = options.fs || _fs;
  const shouldThrow = "throws" in options ? options.throws : true;
  let data = await universalify.fromCallback(fs2.readFile)(file2, options);
  data = stripBom(data);
  let obj;
  try {
    obj = JSON.parse(data, options ? options.reviver : null);
  } catch (err) {
    if (shouldThrow) {
      err.message = `${file2}: ${err.message}`;
      throw err;
    } else {
      return null;
    }
  }
  return obj;
}
const readFile = universalify.fromPromise(_readFile);
function readFileSync(file2, options = {}) {
  if (typeof options === "string") {
    options = { encoding: options };
  }
  const fs2 = options.fs || _fs;
  const shouldThrow = "throws" in options ? options.throws : true;
  try {
    let content = fs2.readFileSync(file2, options);
    content = stripBom(content);
    return JSON.parse(content, options.reviver);
  } catch (err) {
    if (shouldThrow) {
      err.message = `${file2}: ${err.message}`;
      throw err;
    } else {
      return null;
    }
  }
}
async function _writeFile(file2, obj, options = {}) {
  const fs2 = options.fs || _fs;
  const str = stringify$2(obj, options);
  await universalify.fromCallback(fs2.writeFile)(file2, str, options);
}
const writeFile = universalify.fromPromise(_writeFile);
function writeFileSync(file2, obj, options = {}) {
  const fs2 = options.fs || _fs;
  const str = stringify$2(obj, options);
  return fs2.writeFileSync(file2, str, options);
}
var jsonfile$1 = {
  readFile,
  readFileSync,
  writeFile,
  writeFileSync
};
const jsonFile$1 = jsonfile$1;
var jsonfile = {
  // jsonfile exports
  readJson: jsonFile$1.readFile,
  readJsonSync: jsonFile$1.readFileSync,
  writeJson: jsonFile$1.writeFile,
  writeJsonSync: jsonFile$1.writeFileSync
};
const u$2 = universalify$1.fromPromise;
const fs$3 = fs$i;
const path$2 = require$$1;
const mkdir = mkdirs$2;
const pathExists$1 = pathExists_1.pathExists;
async function outputFile$1(file2, data, encoding = "utf-8") {
  const dir = path$2.dirname(file2);
  if (!await pathExists$1(dir)) {
    await mkdir.mkdirs(dir);
  }
  return fs$3.writeFile(file2, data, encoding);
}
function outputFileSync$1(file2, ...args) {
  const dir = path$2.dirname(file2);
  if (!fs$3.existsSync(dir)) {
    mkdir.mkdirsSync(dir);
  }
  fs$3.writeFileSync(file2, ...args);
}
var outputFile_1 = {
  outputFile: u$2(outputFile$1),
  outputFileSync: outputFileSync$1
};
const { stringify: stringify$1 } = utils;
const { outputFile } = outputFile_1;
async function outputJson(file2, data, options = {}) {
  const str = stringify$1(data, options);
  await outputFile(file2, str, options);
}
var outputJson_1 = outputJson;
const { stringify } = utils;
const { outputFileSync } = outputFile_1;
function outputJsonSync(file2, data, options) {
  const str = stringify(data, options);
  outputFileSync(file2, str, options);
}
var outputJsonSync_1 = outputJsonSync;
const u$1 = universalify$1.fromPromise;
const jsonFile = jsonfile;
jsonFile.outputJson = u$1(outputJson_1);
jsonFile.outputJsonSync = outputJsonSync_1;
jsonFile.outputJSON = jsonFile.outputJson;
jsonFile.outputJSONSync = jsonFile.outputJsonSync;
jsonFile.writeJSON = jsonFile.writeJson;
jsonFile.writeJSONSync = jsonFile.writeJsonSync;
jsonFile.readJSON = jsonFile.readJson;
jsonFile.readJSONSync = jsonFile.readJsonSync;
var json = jsonFile;
const fs$2 = fs$i;
const path$1 = require$$1;
const { copy } = copy$1;
const { remove } = remove_1;
const { mkdirp } = mkdirs$2;
const { pathExists } = pathExists_1;
const stat$1 = stat$4;
async function move$1(src, dest, opts = {}) {
  const overwrite = opts.overwrite || opts.clobber || false;
  const { srcStat, isChangingCase = false } = await stat$1.checkPaths(src, dest, "move", opts);
  await stat$1.checkParentPaths(src, srcStat, dest, "move");
  const destParent = path$1.dirname(dest);
  const parsedParentPath = path$1.parse(destParent);
  if (parsedParentPath.root !== destParent) {
    await mkdirp(destParent);
  }
  return doRename$1(src, dest, overwrite, isChangingCase);
}
async function doRename$1(src, dest, overwrite, isChangingCase) {
  if (!isChangingCase) {
    if (overwrite) {
      await remove(dest);
    } else if (await pathExists(dest)) {
      throw new Error("dest already exists.");
    }
  }
  try {
    await fs$2.rename(src, dest);
  } catch (err) {
    if (err.code !== "EXDEV") {
      throw err;
    }
    await moveAcrossDevice$1(src, dest, overwrite);
  }
}
async function moveAcrossDevice$1(src, dest, overwrite) {
  const opts = {
    overwrite,
    errorOnExist: true,
    preserveTimestamps: true
  };
  await copy(src, dest, opts);
  return remove(src);
}
var move_1 = move$1;
const fs$1 = gracefulFs;
const path = require$$1;
const copySync = copy$1.copySync;
const removeSync = remove_1.removeSync;
const mkdirpSync = mkdirs$2.mkdirpSync;
const stat = stat$4;
function moveSync(src, dest, opts) {
  opts = opts || {};
  const overwrite = opts.overwrite || opts.clobber || false;
  const { srcStat, isChangingCase = false } = stat.checkPathsSync(src, dest, "move", opts);
  stat.checkParentPathsSync(src, srcStat, dest, "move");
  if (!isParentRoot(dest)) mkdirpSync(path.dirname(dest));
  return doRename(src, dest, overwrite, isChangingCase);
}
function isParentRoot(dest) {
  const parent = path.dirname(dest);
  const parsedPath = path.parse(parent);
  return parsedPath.root === parent;
}
function doRename(src, dest, overwrite, isChangingCase) {
  if (isChangingCase) return rename(src, dest, overwrite);
  if (overwrite) {
    removeSync(dest);
    return rename(src, dest, overwrite);
  }
  if (fs$1.existsSync(dest)) throw new Error("dest already exists.");
  return rename(src, dest, overwrite);
}
function rename(src, dest, overwrite) {
  try {
    fs$1.renameSync(src, dest);
  } catch (err) {
    if (err.code !== "EXDEV") throw err;
    return moveAcrossDevice(src, dest, overwrite);
  }
}
function moveAcrossDevice(src, dest, overwrite) {
  const opts = {
    overwrite,
    errorOnExist: true,
    preserveTimestamps: true
  };
  copySync(src, dest, opts);
  return removeSync(src);
}
var moveSync_1 = moveSync;
const u = universalify$1.fromPromise;
var move = {
  move: u(move_1),
  moveSync: moveSync_1
};
var lib = {
  // Export promiseified graceful-fs:
  ...fs$i,
  // Export extra methods:
  ...copy$1,
  ...empty,
  ...ensure,
  ...json,
  ...mkdirs$2,
  ...move,
  ...outputFile_1,
  ...pathExists_1,
  ...remove_1
};
const fs = /* @__PURE__ */ getDefaultExportFromCjs(lib);
electron.protocol.registerSchemesAsPrivileged([
  { scheme: "projectsong-media", privileges: { bypassCSP: true, stream: true, supportFetchAPI: true, corsEnabled: true } }
]);
const __dirname$1 = require$$1.dirname(url.fileURLToPath(typeof document === "undefined" ? require("url").pathToFileURL(__filename).href : _documentCurrentScript && _documentCurrentScript.tagName.toUpperCase() === "SCRIPT" && _documentCurrentScript.src || new URL("main.js", document.baseURI).href));
const isDev = process.env.NODE_ENV === "development" || !electron.app.isPackaged;
const getUnpackedPath = (p) => isDev ? p : p.replace("app.asar", "app.asar.unpacked");
const ytDlpExe = os.platform() === "win32" ? "yt-dlp.exe" : "yt-dlp";
const bundledYtDlpPath = getUnpackedPath(require$$1.join(__dirname$1, "../node_modules/youtube-dl-exec/bin", ytDlpExe));
function resolveYtDlpPath() {
  if (isDev && os.platform() === "win32" && process.env.APPDATA) {
    try {
      const pyRoot = require$$1.join(process.env.APPDATA, "Python");
      if (fs.existsSync(pyRoot)) {
        for (const entry of fs.readdirSync(pyRoot)) {
          const candidate = require$$1.join(pyRoot, entry, "Scripts", ytDlpExe);
          if (fs.existsSync(candidate)) {
            return candidate;
          }
        }
      }
    } catch {
    }
  }
  return bundledYtDlpPath;
}
const ytDlpPath = resolveYtDlpPath();
const youtubedl = youtubeDlExec.create(ytDlpPath);
const ffmpegExe = os.platform() === "win32" ? "ffmpeg.exe" : "ffmpeg";
const ffprobeExe = os.platform() === "win32" ? "ffprobe.exe" : "ffprobe";
const ffmpegSrc = getUnpackedPath(require$$1.join(__dirname$1, "../node_modules/ffmpeg-static", ffmpegExe));
const platformFolder = os.platform() === "win32" ? "win32" : os.platform() === "darwin" ? "darwin" : "linux";
const archFolder = os.arch();
const ffprobeSrc = getUnpackedPath(require$$1.join(__dirname$1, "../node_modules/ffprobe-static/bin", platformFolder, archFolder, ffprobeExe));
const ffmpegDir = require$$1.dirname(ffmpegSrc);
const ffprobeDir = require$$1.dirname(ffprobeSrc);
process.env.PATH = `${ffmpegDir}${require$$1.delimiter}${ffprobeDir}${require$$1.delimiter}${process.env.PATH}`;
const DOWNLOADS_DIR = require$$1.join(electron.app.getPath("music"), "ProjectSong");
const CACHE_DIR = require$$1.join(electron.app.getPath("userData"), "StreamCache");
const YT_COOKIES_PATH = require$$1.join(electron.app.getPath("userData"), "yt-cookies.txt");
fs.ensureDirSync(DOWNLOADS_DIR);
fs.ensureDirSync(CACHE_DIR);
function getValidCookiesPath() {
  try {
    if (fs.existsSync(YT_COOKIES_PATH) && fs.statSync(YT_COOKIES_PATH).size > 32) {
      return YT_COOKIES_PATH;
    }
  } catch {
  }
  return null;
}
async function exportYoutubeCookiesToNetscape(ses) {
  const allCookies = await ses.cookies.get({});
  const ytCookies = allCookies.filter((c) => {
    const d = (c.domain || "").toLowerCase();
    return d.endsWith("youtube.com") || d.endsWith("google.com") || d.endsWith("googlevideo.com");
  });
  const ytDomainAuthNames = /* @__PURE__ */ new Set([
    "LOGIN_INFO",
    "SAPISID",
    "__Secure-1PSID",
    "__Secure-3PSID",
    "SID"
  ]);
  const hasYoutubeDomainAuth = ytCookies.some((c) => {
    const d = (c.domain || "").toLowerCase();
    return d.endsWith("youtube.com") && ytDomainAuthNames.has(c.name) && Boolean(c.value);
  });
  if (!hasYoutubeDomainAuth) return false;
  const lines = ["# Netscape HTTP Cookie File"];
  for (const c of ytCookies) {
    const domain = c.domain || "";
    const includeSubdomains = domain.startsWith(".") ? "TRUE" : "FALSE";
    const path2 = c.path || "/";
    const secure = c.secure ? "TRUE" : "FALSE";
    const expires = c.expirationDate ? Math.floor(c.expirationDate) : Math.floor(Date.now() / 1e3) + 86400 * 180;
    lines.push(`${domain}	${includeSubdomains}	${path2}	${secure}	${expires}	${c.name}	${c.value}`);
  }
  await fs.writeFile(YT_COOKIES_PATH, lines.join("\n") + "\n", "utf8");
  return true;
}
function cleanOldCache() {
  try {
    const files = fs.readdirSync(CACHE_DIR);
    const now = Date.now();
    const ONE_DAY = 24 * 60 * 60 * 1e3;
    for (const file2 of files) {
      const filePath = require$$1.join(CACHE_DIR, file2);
      const stats = fs.statSync(filePath);
      if (now - stats.mtimeMs > ONE_DAY) {
        fs.unlinkSync(filePath);
        console.log(`🗑️ [Cache] Deleted old stream cache: ${file2}`);
      }
    }
  } catch (err) {
    console.error("Error cleaning cache:", err);
  }
}
function findLocalAudio(videoId) {
  try {
    const downloadFiles = fs.readdirSync(DOWNLOADS_DIR);
    const match = downloadFiles.find((f) => f.includes(`[${videoId}]`) && f.endsWith(".mp3"));
    if (match) return `projectsong-media://local?path=${encodeURIComponent(require$$1.join(DOWNLOADS_DIR, match).replace(/\\/g, "/"))}`;
  } catch (e) {
  }
  const cacheFileWebm = require$$1.join(CACHE_DIR, `${videoId}.webm`);
  if (fs.existsSync(cacheFileWebm)) {
    fs.utimesSync(cacheFileWebm, /* @__PURE__ */ new Date(), /* @__PURE__ */ new Date());
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileWebm.replace(/\\/g, "/"))}`;
  }
  const cacheFileM4a = require$$1.join(CACHE_DIR, `${videoId}.m4a`);
  if (fs.existsSync(cacheFileM4a)) {
    fs.utimesSync(cacheFileM4a, /* @__PURE__ */ new Date(), /* @__PURE__ */ new Date());
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileM4a.replace(/\\/g, "/"))}`;
  }
  const cacheFileMp3 = require$$1.join(CACHE_DIR, `${videoId}.mp3`);
  if (fs.existsSync(cacheFileMp3)) {
    fs.utimesSync(cacheFileMp3, /* @__PURE__ */ new Date(), /* @__PURE__ */ new Date());
    return `projectsong-media://local?path=${encodeURIComponent(cacheFileMp3.replace(/\\/g, "/"))}`;
  }
  return null;
}
let mainWindow = null;
let miniWidgetWindow = null;
let lastWidgetState = null;
let miniWidgetExpanded = false;
function createMiniWidgetWindow() {
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) return miniWidgetWindow;
  const { workArea } = electron.screen.getPrimaryDisplay();
  const width = 232;
  const height = 56;
  const x = Math.round(workArea.x + (workArea.width - width) / 2);
  const y = Math.round(workArea.y + 14);
  miniWidgetWindow = new electron.BrowserWindow({
    title: "Audixel Mini",
    width,
    height,
    x,
    y,
    frame: false,
    transparent: false,
    backgroundColor: "#00000000",
    backgroundMaterial: "acrylic",
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: true,
    roundedCorners: true,
    show: false,
    webPreferences: {
      preload: require$$1.join(__dirname$1, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
      sandbox: false
    }
  });
  miniWidgetWindow.setAlwaysOnTop(true, "floating");
  if (isDev) {
    miniWidgetWindow.loadURL("http://localhost:5173/?miniWidget=1#/mini-widget");
  } else {
    miniWidgetWindow.loadFile(require$$1.join(__dirname$1, "../dist/index.html"), {
      search: "miniWidget=1",
      hash: "/mini-widget"
    });
  }
  miniWidgetWindow.webContents.on("did-finish-load", () => {
    if (lastWidgetState && miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
      miniWidgetWindow.webContents.send("mini-widget-state", lastWidgetState);
    }
  });
  miniWidgetWindow.on("closed", () => {
    miniWidgetWindow = null;
  });
  return miniWidgetWindow;
}
function destroyMiniWidgetWindow() {
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
    miniWidgetWindow.destroy();
  }
  miniWidgetWindow = null;
  miniWidgetExpanded = false;
}
function createWindow() {
  const { x: waX, y: waY, width: waW, height: waH } = electron.screen.getPrimaryDisplay().workArea;
  const winWidth = Math.min(1200, Math.max(640, waW - 32));
  const winHeight = Math.min(800, Math.max(480, waH - 32));
  const winX = Math.round(waX + (waW - winWidth) / 2);
  const winY = Math.round(waY + (waH - winHeight) / 2);
  mainWindow = new electron.BrowserWindow({
    title: "Audixel",
    x: winX,
    y: winY,
    width: winWidth,
    height: winHeight,
    minWidth: Math.min(760, waW - 32),
    minHeight: Math.min(520, waH - 32),
    icon: require$$1.join(__dirname$1, "../dist/images/audixel-geometric-logo.svg"),
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#00000000",
      symbolColor: "#ffffff",
      height: 32
    },
    webPreferences: {
      preload: require$$1.join(__dirname$1, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
      sandbox: false
    }
  });
  if (!isDev) {
    const distDir = require$$1.join(__dirname$1, "../dist");
    mainWindow.webContents.session.webRequest.onBeforeRequest(
      { urls: ["file:///*"] },
      (details, callback) => {
        try {
          const urlStr = details.url;
          if (urlStr.includes("/dist/")) {
            return callback({});
          }
          let pathname = "";
          try {
            const parsed = new URL(urlStr);
            pathname = decodeURIComponent(parsed.pathname);
          } catch {
            return callback({});
          }
          const cleanPath = pathname.replace(/^\/?[a-zA-Z]:\//, "").replace(/^\/+/, "");
          if (cleanPath && !cleanPath.endsWith(".html")) {
            const candidate = require$$1.join(distDir, cleanPath);
            if (fs.existsSync(candidate)) {
              return callback({ redirectURL: `file:///${candidate.replace(/\\/g, "/")}` });
            }
          }
        } catch (err) {
          console.error("Error redirecting public asset:", err);
        }
        callback({});
      }
    );
  }
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(require$$1.join(__dirname$1, "../dist/index.html"));
  }
  mainWindow.on("minimize", () => {
    const widget = createMiniWidgetWindow();
    if (lastWidgetState) {
      widget.webContents.send("mini-widget-state", lastWidgetState);
    }
    widget.showInactive();
  });
  mainWindow.on("restore", () => {
    destroyMiniWidgetWindow();
  });
  mainWindow.on("show", () => {
    destroyMiniWidgetWindow();
  });
  mainWindow.on("closed", () => {
    destroyMiniWidgetWindow();
    mainWindow = null;
  });
}
electron.app.commandLine.appendSwitch("js-flags", "--max-old-space-size=512");
electron.app.commandLine.appendSwitch("disk-cache-size", String(50 * 1024 * 1024));
electron.app.whenReady().then(() => {
  const MIME_BY_EXT = {
    ".webm": "video/webm",
    ".mp4": "video/mp4",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp"
  };
  electron.protocol.handle("projectsong-media", async (request) => {
    try {
      const urlObj = new URL(request.url);
      const rawPath = urlObj.searchParams.get("path");
      const targetPath = rawPath ? rawPath : decodeURIComponent(request.url.replace("projectsong-media://", ""));
      if (!targetPath || !fs.existsSync(targetPath)) {
        console.error("[projectsong-media] File not found:", targetPath);
        return new Response("Not found", { status: 404 });
      }
      const ext = require$$1.extname(targetPath).toLowerCase();
      const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
      const fetchHeaders = {};
      const rangeHeader = request.headers.get("range");
      if (rangeHeader) {
        fetchHeaders["Range"] = rangeHeader;
      }
      const fileUrl = url.pathToFileURL(targetPath).toString();
      const resp = await electron.net.fetch(fileUrl, {
        method: request.method,
        headers: fetchHeaders
      });
      const headers = new Headers(resp.headers);
      headers.set("Access-Control-Allow-Origin", "*");
      headers.set("Accept-Ranges", "bytes");
      if (!headers.get("content-type") || headers.get("content-type") === "application/octet-stream") {
        headers.set("Content-Type", contentType);
      }
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers
      });
    } catch (error) {
      console.error("[projectsong-media] error:", error);
      return new Response("Internal error", { status: 500 });
    }
  });
  cleanOldCache();
  setInterval(cleanOldCache, 60 * 60 * 1e3);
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
const inFlightStreams = /* @__PURE__ */ new Map();
electron.ipcMain.handle("getStreamUrl", async (_, videoId) => {
  const localUrl = findLocalAudio(videoId);
  if (localUrl) {
    console.log(`⚡ [Cache] Found local audio for ${videoId}`);
    mainWindow == null ? void 0 : mainWindow.webContents.send("stream-download-progress", {
      videoId,
      percent: 100,
      downloadedBytes: 0,
      totalBytes: 0
    });
    return localUrl;
  }
  const existing = inFlightStreams.get(videoId);
  if (existing) {
    return existing;
  }
  const downloadPromise = (async () => {
    var _a, _b, _c;
    const url2 = `https://www.youtube.com/watch?v=${videoId}`;
    const cacheFile = require$$1.join(CACHE_DIR, `${videoId}.webm`);
    console.log(`
🎵 [Local yt-dlp] Downloading audio for ${videoId} to cache...`);
    try {
      await exportYoutubeCookiesToNetscape(electron.session.fromPartition("persist:yt-auth"));
    } catch {
    }
    const streamCookies = getValidCookiesPath();
    const maxRetries = 3;
    const retryIntervalMs = 1e3;
    const attemptTimeoutMs = 45e3;
    const clientFallbackArgs = streamCookies ? [
      { extractorArgs: "youtube:player_client=web,mweb", useCookies: true },
      { extractorArgs: void 0, useCookies: true },
      { extractorArgs: "youtube:player_client=android_vr", useCookies: false }
    ] : [
      { extractorArgs: void 0, useCookies: false },
      { extractorArgs: "youtube:player_client=tv,web", useCookies: false },
      { extractorArgs: "youtube:player_client=android_vr", useCookies: false }
    ];
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      let stderrLog = "";
      let subprocess = null;
      let timeoutId = null;
      const attemptCfg = clientFallbackArgs[attempt - 1];
      try {
        const ytdlpOpts = {
          format: attempt === 1 ? "bestaudio[ext=webm]/bestaudio/best" : "bestaudio/best",
          socketTimeout: 10,
          retries: 2,
          fragmentRetries: 2,
          output: cacheFile,
          noWarnings: true,
          noPlaylist: true,
          newline: true,
          progressTemplate: "%(progress)j",
          jsRuntimes: "node"
        };
        if (attemptCfg.extractorArgs) {
          ytdlpOpts.extractorArgs = attemptCfg.extractorArgs;
        }
        if (streamCookies && attemptCfg.useCookies) {
          ytdlpOpts.cookies = streamCookies;
        }
        subprocess = youtubedl.exec(url2, ytdlpOpts);
        let lastPercent = 0;
        (_a = subprocess.stderr) == null ? void 0 : _a.on("data", (data) => {
          stderrLog += data.toString();
        });
        (_b = subprocess.stdout) == null ? void 0 : _b.on("data", (data) => {
          const lines = data.toString().split("\n").filter((l) => l.trim());
          for (const line of lines) {
            try {
              const progress = JSON.parse(line);
              let percent = 0;
              if (progress._percent_str) {
                percent = parseFloat(progress._percent_str.replace("%", "").trim());
              } else if (progress.downloaded_bytes && progress.total_bytes) {
                percent = progress.downloaded_bytes / progress.total_bytes * 100;
              }
              if (percent > lastPercent) {
                lastPercent = percent;
              }
              mainWindow == null ? void 0 : mainWindow.webContents.send("stream-download-progress", {
                videoId,
                percent: Math.min(lastPercent, 99.9),
                downloadedBytes: progress.downloaded_bytes || 0,
                totalBytes: progress.total_bytes || progress.total_bytes_estimate || 0
              });
            } catch {
            }
          }
        });
        await Promise.race([
          subprocess,
          new Promise((_2, reject) => {
            timeoutId = setTimeout(() => {
              try {
                subprocess == null ? void 0 : subprocess.kill("SIGTERM");
              } catch {
              }
              reject(new Error(`yt-dlp timed out after ${attemptTimeoutMs / 1e3}s`));
            }, attemptTimeoutMs);
          })
        ]);
        if (timeoutId) clearTimeout(timeoutId);
        console.log(`✅ [Local yt-dlp] Cached successfully for ${videoId}`);
        mainWindow == null ? void 0 : mainWindow.webContents.send("stream-download-progress", {
          videoId,
          percent: 100,
          downloadedBytes: 0,
          totalBytes: 0
        });
        return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, "/"))}`;
      } catch (error) {
        if (timeoutId) clearTimeout(timeoutId);
        try {
          subprocess == null ? void 0 : subprocess.kill("SIGTERM");
        } catch {
        }
        console.error(`❌ [Local yt-dlp] Download failed for ${videoId} (Attempt ${attempt}/${maxRetries})`);
        console.error(`[yt-dlp Exit Code]: ${error.exitCode ?? error.code ?? "unknown"}`);
        const actualStderr = stderrLog || error.stderr || "";
        if (actualStderr) {
          console.error(`[yt-dlp STDERR]:
${actualStderr.trim()}`);
        }
        if (error.message && !actualStderr.includes(error.message)) {
          console.error(`[execa MESSAGE]:
${error.message}`);
        }
        let userFriendlyError = "Song didn't load. Please try again.";
        if (actualStderr.includes("Video unavailable") || actualStderr.includes("Private video")) {
          userFriendlyError = "This video is unavailable (it might be private or deleted).";
        } else if (actualStderr.includes("HTTP Error 403")) {
          userFriendlyError = "YouTube blocked the request (HTTP 403).";
        } else if (actualStderr.includes("Sign in to confirm your age")) {
          userFriendlyError = "This video is age-restricted and requires authentication.";
        } else if ((_c = error.message) == null ? void 0 : _c.includes("timed out")) {
          userFriendlyError = "Stream timed out while loading.";
        }
        for (const p of [cacheFile, `${cacheFile}.part`, `${cacheFile}.ytdl`]) {
          try {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch {
          }
        }
        if (attempt === maxRetries) {
          mainWindow == null ? void 0 : mainWindow.webContents.send("stream-download-error", {
            videoId,
            error: userFriendlyError
          });
          return null;
        }
        console.log(`⏳ Waiting ${retryIntervalMs}ms before retrying...`);
        await new Promise((resolve) => setTimeout(resolve, retryIntervalMs));
      }
    }
    return null;
  })().finally(() => {
    inFlightStreams.delete(videoId);
  });
  inFlightStreams.set(videoId, downloadPromise);
  return downloadPromise;
});
const inFlightBgVideos = /* @__PURE__ */ new Map();
const BG_VIDEO_CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
function cleanupExpiredBgVideos() {
  try {
    const now = Date.now();
    for (const file2 of fs.readdirSync(CACHE_DIR)) {
      if (!file2.startsWith("bg_") || !file2.endsWith(".webm") && !file2.endsWith(".mp4")) continue;
      const fullPath = require$$1.join(CACHE_DIR, file2);
      try {
        const stat2 = fs.statSync(fullPath);
        if (file2.endsWith(".mp4") || now - stat2.mtimeMs > BG_VIDEO_CACHE_TTL_MS) {
          fs.unlinkSync(fullPath);
        }
      } catch {
      }
    }
  } catch {
  }
}
electron.ipcMain.handle("searchYouTubeVideos", async (_, { query, limit = 12 }) => {
  const clean = (query || "").trim();
  if (!clean) return [];
  const count = Math.max(1, Math.min(20, Number(limit) || 12));
  try {
    const out = await youtubedl(`ytsearch${count}:${clean}`, {
      dumpSingleJson: true,
      flatPlaylist: true,
      noWarnings: true,
      skipDownload: true
    });
    const entries = Array.isArray(out == null ? void 0 : out.entries) ? out.entries : [];
    return entries.filter((e) => e == null ? void 0 : e.id).map((e) => {
      var _a;
      return {
        video_id: String(e.id),
        title: String(e.title || "Untitled"),
        channel: String(e.uploader || e.channel || "YouTube"),
        duration: Number(e.duration) || 0,
        thumbnail_url: (Array.isArray(e.thumbnails) && e.thumbnails.length > 0 ? (_a = e.thumbnails[e.thumbnails.length - 1]) == null ? void 0 : _a.url : e.thumbnail) || `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`
      };
    });
  } catch (err) {
    console.error("❌ [Local yt-dlp] Video search failed:", (err == null ? void 0 : err.message) || err);
    return [];
  }
});
electron.ipcMain.handle("getBackgroundVideoUrl", async (_, videoId) => {
  if (!videoId || typeof videoId !== "string") return null;
  cleanupExpiredBgVideos();
  const cacheFile = require$$1.join(CACHE_DIR, `bg_${videoId}.webm`);
  if (fs.existsSync(cacheFile)) {
    try {
      const stat2 = fs.statSync(cacheFile);
      if (stat2.size > 5e4 && Date.now() - stat2.mtimeMs <= BG_VIDEO_CACHE_TTL_MS) {
        return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, "/"))}`;
      }
      fs.unlinkSync(cacheFile);
    } catch {
    }
  }
  const existing = inFlightBgVideos.get(videoId);
  if (existing) return existing;
  const promise = (async () => {
    var _a;
    const url2 = `https://www.youtube.com/watch?v=${videoId}`;
    console.log(`
🎬 [Local yt-dlp] Preparing background video for ${videoId}...`);
    try {
      await exportYoutubeCookiesToNetscape(electron.session.fromPartition("persist:yt-auth"));
    } catch {
    }
    const streamCookies = getValidCookiesPath();
    const attempts = streamCookies ? [
      { extractorArgs: "youtube:player_client=web,mweb", useCookies: true },
      { extractorArgs: void 0, useCookies: true },
      { extractorArgs: "youtube:player_client=android_vr", useCookies: false }
    ] : [
      { extractorArgs: void 0, useCookies: false },
      { extractorArgs: "youtube:player_client=android_vr", useCookies: false }
    ];
    for (let i = 0; i < attempts.length; i++) {
      const cfg = attempts[i];
      let subprocess = null;
      let timeoutId = null;
      let stderrLog = "";
      try {
        const ytdlpOpts = {
          // Prefer WebM VP9/VP8 <= 480p because stock Electron Chromium lacks proprietary H.264 (avc1) decoders
          format: "bestvideo[ext=webm][vcodec^=vp9][height<=480]/bestvideo[ext=webm][height<=480]/best[ext=webm][height<=480]/bestvideo[vcodec^=vp9][height<=480]/bestvideo[vcodec^=vp8][height<=480]/bestvideo[vcodec^=av01][height<=480]/best[height<=480]",
          socketTimeout: 15,
          retries: 2,
          fragmentRetries: 2,
          output: cacheFile,
          noWarnings: true,
          noPlaylist: true,
          jsRuntimes: "node"
        };
        if (cfg.extractorArgs) ytdlpOpts.extractorArgs = cfg.extractorArgs;
        if (streamCookies && cfg.useCookies) ytdlpOpts.cookies = streamCookies;
        subprocess = youtubedl.exec(url2, ytdlpOpts);
        (_a = subprocess.stderr) == null ? void 0 : _a.on("data", (d) => {
          stderrLog += d.toString();
        });
        await Promise.race([
          subprocess,
          new Promise((_2, reject) => {
            timeoutId = setTimeout(() => {
              try {
                subprocess == null ? void 0 : subprocess.kill("SIGTERM");
              } catch {
              }
              reject(new Error("Background video download timed out"));
            }, 9e4);
          })
        ]);
        if (timeoutId) clearTimeout(timeoutId);
        if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 5e4) {
          console.log(`✅ [Local yt-dlp] Background video ready for ${videoId}`);
          return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, "/"))}`;
        }
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        try {
          subprocess == null ? void 0 : subprocess.kill("SIGTERM");
        } catch {
        }
        console.error(`❌ [Local yt-dlp] Background video failed (${i + 1}/${attempts.length}):`, (stderrLog || (err == null ? void 0 : err.message) || "").slice(0, 400));
        for (const p of [cacheFile, `${cacheFile}.part`, `${cacheFile}.ytdl`]) {
          try {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch {
          }
        }
      }
    }
    return null;
  })().finally(() => {
    inFlightBgVideos.delete(videoId);
  });
  inFlightBgVideos.set(videoId, promise);
  return promise;
});
electron.ipcMain.handle("downloadAudio", async (_, { videoId, title }) => {
  const url2 = `https://www.youtube.com/watch?v=${videoId}`;
  const safeTitle = title.replace(/[<>:"\/\\|?*]+/g, "_");
  const baseOutputPath = require$$1.join(DOWNLOADS_DIR, `${safeTitle} [${videoId}]`);
  const outputPath = `${baseOutputPath}.mp3`;
  const imagePath = `${baseOutputPath}.jpg`;
  const lyricsPath = `${baseOutputPath}.txt`;
  if (fs.existsSync(outputPath)) {
    return { success: true, message: "Already downloaded" };
  }
  console.log(`
⬇️ [Local yt-dlp] Downloading ${title} to ${DOWNLOADS_DIR}...`);
  try {
    try {
      const lrcUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(title)}`;
      const lrcRes = await fetch(lrcUrl);
      if (lrcRes.ok) {
        const data = await lrcRes.json();
        if (data && (data.syncedLyrics || data.plainLyrics)) {
          fs.writeFileSync(lyricsPath, data.syncedLyrics || data.plainLyrics);
        }
      }
    } catch (err) {
      console.log("Could not download lyrics", err);
    }
    try {
      const imgUrl = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
      const imgRes = await fetch(imgUrl);
      if (imgRes.ok) {
        const buffer = await imgRes.arrayBuffer();
        fs.writeFileSync(imagePath, Buffer.from(buffer));
      } else {
        const mqRes = await fetch(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`);
        if (mqRes.ok) {
          const mqBuffer = await mqRes.arrayBuffer();
          fs.writeFileSync(imagePath, Buffer.from(mqBuffer));
        }
      }
    } catch (err) {
      console.log("Could not download thumbnail", err);
    }
    const dlCookies = getValidCookiesPath();
    await youtubedl(url2, {
      format: "bestaudio/best",
      extractAudio: true,
      audioFormat: "mp3",
      audioQuality: 0,
      socketTimeout: 10,
      retries: 3,
      fragmentRetries: 3,
      output: outputPath,
      noWarnings: true,
      quiet: true,
      noPlaylist: true,
      ...dlCookies ? { cookies: dlCookies } : {}
    });
    console.log(`✅ [Local yt-dlp] Download finished successfully!`);
    return { success: true };
  } catch (error) {
    console.error(`❌ [Local yt-dlp] Error downloading audio:`);
    console.error(`[yt-dlp Exit Code]: ${error.exitCode ?? error.code ?? "unknown"}`);
    if (error.stderr) console.error(`[yt-dlp STDERR]:
${error.stderr}`);
    if (error.message) console.error(`[MESSAGE]:
${error.message}`);
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    if (fs.existsSync(`${outputPath}.part`)) fs.unlinkSync(`${outputPath}.part`);
    let errorMsg = error.message;
    if (error.stderr) {
      if (error.stderr.includes("Video unavailable")) errorMsg = "Video is unavailable (private/deleted).";
      else if (error.stderr.includes("HTTP Error 403")) errorMsg = "YouTube blocked the download (HTTP 403).";
    }
    return { success: false, error: errorMsg };
  }
});
electron.ipcMain.handle("cacheImage", async (_, { videoId, url: url2 }) => {
  const cacheFile = require$$1.join(CACHE_DIR, `${videoId}.jpg`);
  if (fs.existsSync(cacheFile)) return;
  try {
    const file2 = fs.createWriteStream(cacheFile);
    https.get(url2, (response) => {
      response.pipe(file2);
      file2.on("finish", () => {
        file2.close();
      });
    }).on("error", (err) => {
      fs.unlink(cacheFile, () => {
      });
    });
  } catch (err) {
    console.error("Failed to cache image", err);
  }
});
electron.ipcMain.handle("getCachedImage", async (_, videoId) => {
  const cacheFile = require$$1.join(CACHE_DIR, `${videoId}.jpg`);
  if (fs.existsSync(cacheFile)) {
    fs.utimesSync(cacheFile, /* @__PURE__ */ new Date(), /* @__PURE__ */ new Date());
    return `projectsong-media://local?path=${encodeURIComponent(cacheFile.replace(/\\/g, "/"))}`;
  }
  return null;
});
electron.ipcMain.handle("getStreamCacheStats", async () => {
  try {
    cleanOldCache();
    const files = fs.readdirSync(CACHE_DIR);
    let totalBytes = 0;
    let audioCount = 0;
    let imageCount = 0;
    for (const file2 of files) {
      try {
        const stats = fs.statSync(require$$1.join(CACHE_DIR, file2));
        totalBytes += stats.size;
        if (file2.endsWith(".webm") || file2.endsWith(".m4a") || file2.endsWith(".mp3")) {
          audioCount++;
        } else if (file2.endsWith(".jpg") || file2.endsWith(".png") || file2.endsWith(".webp")) {
          imageCount++;
        }
      } catch (e) {
      }
    }
    return {
      count: files.length,
      audioCount,
      imageCount,
      sizeBytes: totalBytes
    };
  } catch (err) {
    return { count: 0, audioCount: 0, imageCount: 0, sizeBytes: 0 };
  }
});
electron.ipcMain.handle("listCachedSongs", async () => {
  try {
    cleanOldCache();
    const files = fs.readdirSync(CACHE_DIR);
    const items = [];
    for (const file2 of files) {
      if (file2.startsWith("bg_")) continue;
      if (!(file2.endsWith(".webm") || file2.endsWith(".m4a") || file2.endsWith(".mp3"))) continue;
      try {
        const stats = fs.statSync(require$$1.join(CACHE_DIR, file2));
        const videoId = file2.replace(/\.(webm|m4a|mp3)$/i, "");
        items.push({ fileName: file2, videoId, sizeBytes: stats.size, updatedAt: stats.mtimeMs });
      } catch {
      }
    }
    items.sort((a, b) => b.updatedAt - a.updatedAt);
    return items;
  } catch {
    return [];
  }
});
electron.ipcMain.handle("removeCachedSong", async (_, videoId) => {
  if (!videoId || typeof videoId !== "string") return { success: false, removed: 0 };
  try {
    const candidates = [
      `${videoId}.webm`,
      `${videoId}.m4a`,
      `${videoId}.mp3`,
      `${videoId}.webm.part`,
      `${videoId}.webm.ytdl`,
      `${videoId}.m4a.part`
    ];
    let removed = 0;
    for (const name of candidates) {
      const fullPath = require$$1.join(CACHE_DIR, name);
      try {
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          removed++;
        }
      } catch {
      }
    }
    return { success: true, removed };
  } catch (err) {
    return { success: false, removed: 0, error: err == null ? void 0 : err.message };
  }
});
electron.ipcMain.handle("clearStreamCache", async () => {
  try {
    const files = fs.readdirSync(CACHE_DIR);
    let deletedCount = 0;
    for (const file2 of files) {
      const filePath = require$$1.join(CACHE_DIR, file2);
      try {
        fs.unlinkSync(filePath);
        deletedCount++;
      } catch (e) {
      }
    }
    console.log(`🗑️ [Cache] Cleared all stream cache (${deletedCount} files deleted, permanent downloads kept safe)`);
    return { success: true, count: deletedCount };
  } catch (err) {
    console.error("Failed to clear stream cache:", err);
    return { success: false, error: err.message };
  }
});
electron.ipcMain.handle("clearAllLocalData", async () => {
  try {
    fs.emptyDirSync(CACHE_DIR);
    fs.emptyDirSync(DOWNLOADS_DIR);
    return { success: true };
  } catch (err) {
    console.error("Failed to clear local data:", err);
    return { success: false, error: err.message };
  }
});
electron.ipcMain.handle("saveImageFile", async (_, { dataUrl, defaultName }) => {
  try {
    const win = mainWindow ?? electron.BrowserWindow.getFocusedWindow() ?? void 0;
    const defaultDir = electron.app.getPath("pictures") || electron.app.getPath("downloads");
    const result = await electron.dialog.showSaveDialog(win, {
      title: "Save Profile Card",
      defaultPath: require$$1.join(defaultDir, defaultName || "audixel-profile.png"),
      filters: [{ name: "PNG Image", extensions: ["png"] }]
    });
    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
    await fs.writeFile(result.filePath, Buffer.from(base64Data, "base64"));
    return { success: true, filePath: result.filePath };
  } catch (err) {
    console.error("Failed to save image file:", err);
    return { success: false, error: (err == null ? void 0 : err.message) || "Failed to save file" };
  }
});
electron.ipcMain.handle("copyImageToClipboard", async (_, { dataUrl }) => {
  try {
    const image = electron.nativeImage.createFromDataURL(dataUrl);
    if (image.isEmpty()) {
      return { success: false, error: "Empty image" };
    }
    electron.clipboard.writeImage(image);
    return { success: true };
  } catch (err) {
    console.error("Failed to copy image to clipboard:", err);
    return { success: false, error: (err == null ? void 0 : err.message) || "Failed to copy image" };
  }
});
electron.ipcMain.on("mini-widget-state", (_event, state) => {
  lastWidgetState = state;
  if (miniWidgetWindow && !miniWidgetWindow.isDestroyed()) {
    miniWidgetWindow.webContents.send("mini-widget-state", state);
  }
});
electron.ipcMain.on("mini-widget-command", (_event, cmd) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("mini-widget-command", cmd);
  }
});
electron.ipcMain.on("mini-widget-move", (_event, { dx, dy }) => {
  if (!miniWidgetWindow || miniWidgetWindow.isDestroyed()) return;
  const bounds = miniWidgetWindow.getBounds();
  const lockedW = miniWidgetExpanded ? 360 : 232;
  const lockedH = miniWidgetExpanded ? 184 : 56;
  miniWidgetWindow.setBounds({
    x: Math.round(bounds.x + dx),
    y: Math.round(bounds.y + dy),
    width: lockedW,
    height: lockedH
  });
});
electron.ipcMain.on("mini-widget-resize", (_event, { expanded }) => {
  miniWidgetExpanded = expanded;
  if (!miniWidgetWindow || miniWidgetWindow.isDestroyed()) return;
  const bounds = miniWidgetWindow.getBounds();
  const { workArea } = electron.screen.getDisplayMatching(bounds);
  const newW = expanded ? 360 : 232;
  const newH = expanded ? 184 : 56;
  const centerX = bounds.x + bounds.width / 2;
  const nextX = Math.max(workArea.x + 8, Math.min(Math.round(centerX - newW / 2), workArea.x + workArea.width - newW - 8));
  const nextY = Math.max(workArea.y + 8, Math.min(bounds.y, workArea.y + workArea.height - newH - 8));
  miniWidgetWindow.setBounds({ x: nextX, y: nextY, width: newW, height: newH });
});
electron.ipcMain.on("mini-widget-restore", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
  destroyMiniWidgetWindow();
});
electron.ipcMain.handle("getYoutubeAuthStatus", async () => {
  return { connected: Boolean(getValidCookiesPath()) };
});
electron.ipcMain.handle("disconnectYoutubeAccount", async () => {
  try {
    if (fs.existsSync(YT_COOKIES_PATH)) {
      await fs.unlink(YT_COOKIES_PATH);
    }
    const authSes = electron.session.fromPartition("persist:yt-auth");
    await authSes.clearStorageData();
  } catch (err) {
    console.error("Failed to disconnect YouTube cookies:", err);
  }
  return { connected: false };
});
electron.ipcMain.handle("connectYoutubeAccount", async () => {
  return await new Promise((resolve) => {
    const authWin = new electron.BrowserWindow({
      title: "Sign in to YouTube",
      width: 520,
      height: 680,
      parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : void 0,
      modal: Boolean(mainWindow && !mainWindow.isDestroyed()),
      autoHideMenuBar: true,
      backgroundColor: "#0f0f12",
      webPreferences: {
        partition: "persist:yt-auth",
        nodeIntegration: false,
        contextIsolation: true
      }
    });
    let settled = false;
    let exportTimer = null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (exportTimer) clearTimeout(exportTimer);
      if (!authWin.isDestroyed()) authWin.close();
      resolve(result);
    };
    const tryExport = (urlStr) => {
      if (settled) return;
      if (!urlStr.includes("youtube.com")) return;
      if (exportTimer) clearTimeout(exportTimer);
      exportTimer = setTimeout(async () => {
        if (settled) return;
        try {
          const ok = await exportYoutubeCookiesToNetscape(authWin.webContents.session);
          if (ok) {
            finish({ connected: true });
          }
        } catch (err) {
          console.error("Cookie export failed:", err);
        }
      }, 900);
    };
    authWin.webContents.on("did-finish-load", () => {
      tryExport(authWin.webContents.getURL());
    });
    authWin.on("closed", () => {
      if (exportTimer) clearTimeout(exportTimer);
      if (!settled) {
        settled = true;
        resolve({ connected: Boolean(getValidCookiesPath()), canceled: true });
      }
    });
    authWin.loadURL("https://accounts.google.com/ServiceLogin?service=youtube&continue=https://www.youtube.com/");
  });
});
