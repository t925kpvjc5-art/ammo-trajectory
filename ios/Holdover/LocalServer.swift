import Foundation
import Network

/// Serves the bundled web app from http://127.0.0.1 so ES modules, the camera,
/// and localStorage work. The port stays fixed so saved favorites survive relaunch.
final class LocalServer {
    static let port: UInt16 = 18765

    var onReady: ((URL) -> Void)?
    var onFail: ((String) -> Void)?

    private let root: URL
    private let queue = DispatchQueue(label: "holdover.local")
    private var listener: NWListener?

    init(root: URL) {
        self.root = root.standardizedFileURL
    }

    func start() throws {
        let params = NWParameters.tcp
        params.requiredInterfaceType = .loopback
        params.allowLocalEndpointReuse = true
        guard let port = NWEndpoint.Port(rawValue: Self.port) else {
            throw URLError(.badURL)
        }
        let listener = try NWListener(using: params, on: port)
        listener.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                let url = URL(string: "http://127.0.0.1:\(Self.port)/")!
                DispatchQueue.main.async { self.onReady?(url) }
            case .failed:
                DispatchQueue.main.async { self.onFail?("Holdover could not start.") }
            default:
                break
            }
        }
        listener.newConnectionHandler = { [weak self] connection in
            self?.serve(connection)
        }
        listener.start(queue: queue)
        self.listener = listener
    }

    private func serve(_ connection: NWConnection) {
        connection.start(queue: queue)
        read(connection, buffer: Data())
    }

    private func read(_ connection: NWConnection, buffer: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16_384) { [weak self] data, _, done, error in
            guard let self else { return }
            var next = buffer
            if let data { next.append(data) }
            if next.count > 32_768 || error != nil {
                connection.cancel()
                return
            }
            if let range = next.range(of: Data("\r\n\r\n".utf8)) {
                self.respond(connection, request: next.subdata(in: next.startIndex..<range.lowerBound))
                return
            }
            if done {
                connection.cancel()
                return
            }
            self.read(connection, buffer: next)
        }
    }

    private func respond(_ connection: NWConnection, request: Data) {
        let text = String(decoding: request, as: UTF8.self)
        let line = text.split(separator: "\r\n", maxSplits: 1, omittingEmptySubsequences: false).first ?? ""
        let parts = line.split(separator: " ")
        let method = parts.count > 0 ? String(parts[0]) : ""
        let rawPath = parts.count > 1 ? String(parts[1]) : "/"
        let path = rawPath.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/"

        guard method == "GET" || method == "HEAD" else {
            send(connection, status: "405 Method Not Allowed", type: "text/plain", body: Data(), headOnly: true)
            return
        }
        guard let file = fileURL(for: path), let body = try? Data(contentsOf: file) else {
            send(connection, status: "404 Not Found", type: "text/plain", body: Data("Not found".utf8), headOnly: method == "HEAD")
            return
        }
        send(connection, status: "200 OK", type: mime(for: file), body: body, headOnly: method == "HEAD")
    }

    private func fileURL(for path: String) -> URL? {
        let trimmed = path == "/" ? "index.html" : String(path.drop(while: { $0 == "/" }))
        guard !trimmed.isEmpty, !trimmed.contains("..") else { return nil }
        let file = root.appendingPathComponent(trimmed).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/") || file.path == root.path else { return nil }
        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: file.path, isDirectory: &isDir), !isDir.boolValue else { return nil }
        return file
    }

    private func mime(for file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        default: return "application/octet-stream"
        }
    }

    private func send(_ connection: NWConnection, status: String, type: String, body: Data, headOnly: Bool) {
        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(type)\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Cache-Control: no-store\r\n"
        header += "Connection: close\r\n\r\n"
        var payload = Data(header.utf8)
        if !headOnly { payload.append(body) }
        connection.send(content: payload, completion: .contentProcessed { _ in
            connection.cancel()
        })
    }
}
