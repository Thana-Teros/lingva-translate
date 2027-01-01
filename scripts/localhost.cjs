// Loopback-only browser access to a trusted Lingva LAN instance.
// Usage: node scripts/localhost.cjs http://192.0.2.1:8092
const http = require("node:http");
const remote = new URL(process.argv[2]);
if (remote.protocol !== "http:" || remote.pathname !== "/" || remote.username || remote.password ||
    !/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)[\d.]+$/.test(remote.hostname)) {
    throw new Error("Expected the HTTP root of a private IPv4 server");
}
const local = "127.0.0.1:18092";
http.createServer((req, res) => {
    if (req.headers.host !== local || (req.headers.origin && req.headers.origin !== "http://" + local) ||
        req.headers["sec-fetch-site"] === "cross-site" && req.method !== "GET" ||
        !["GET", "HEAD", "POST"].includes(req.method) || !/^\/(?!\/)/.test(req.url)) {
        res.writeHead(403).end();
        return;
    }
    const headers = { host: remote.host };
    for (const name of ["content-type", "content-length", "accept", "accept-encoding", "if-none-match", "range"]) {
        if (req.headers[name]) headers[name] = req.headers[name];
    }
    const upstream = http.request({
        hostname: remote.hostname, port: remote.port || 80, method: req.method,
        path: req.url, headers, timeout: 240000
    }, response => {
        const out = { ...response.headers };
        for (const name of ["set-cookie", "access-control-allow-origin", "connection", "transfer-encoding"])
            delete out[name];
        res.writeHead(response.statusCode, out);
        response.on("error", () => res.destroy());
        response.pipe(res);
    });
    upstream.on("timeout", () => upstream.destroy());
    upstream.on("error", () => {
        if (!res.headersSent) res.writeHead(502, { "Content-Type": "text/plain;charset=utf-8" });
        res.end("Serveur Lingva indisponible.");
    });
    res.on("close", () => { if (!res.writableEnded) upstream.destroy(); });
    req.pipe(upstream);
}).listen(18092, "127.0.0.1", () => console.log("Lingva http://" + local));
