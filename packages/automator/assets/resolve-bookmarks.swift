import Foundation

// Resolves Finder bookmark data extracted from the Folder Actions archive into
// absolute paths. Usage: swift resolve-bookmarks.swift <manifest.json>
// manifest: { "bookmarks": [{ "id": "<sha1>", "file": "<bookmark file>" }] }
// Prints:   { "<sha1>": "/absolute/path" }

struct BookmarkEntry: Decodable {
    let id: String
    let file: String
}

struct Manifest: Decodable {
    let bookmarks: [BookmarkEntry]
}

guard
    let data = try? Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])),
    let manifest = try? JSONDecoder().decode(Manifest.self, from: data)
else {
    print("{}")
    exit(1)
}

var paths: [String: String] = [:]
for entry in manifest.bookmarks {
    guard let bookmark = try? Data(contentsOf: URL(fileURLWithPath: entry.file)) else { continue }
    var isStale = false
    guard
        let url = try? URL(
            resolvingBookmarkData: bookmark,
            options: [.withoutUI, .withoutMounting],
            relativeTo: nil,
            bookmarkDataIsStale: &isStale
        )
    else { continue }
    paths[entry.id] = url.path
}

if let json = try? JSONSerialization.data(withJSONObject: paths),
   let text = String(data: json, encoding: .utf8) {
    print(text)
} else {
    print("{}")
    exit(1)
}
