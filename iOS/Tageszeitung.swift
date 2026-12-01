import SwiftUI
import WebKit
import UIKit

@main
struct TageszeitungApp: App {
    var body: some Scene {
        WindowGroup { EditionView() }
    }
}

struct Article: Decodable, Identifiable {
    let id: String
    let title: String
    let topic: String
}

struct EditionView: View {
    @State private var query = ""
    @AppStorage("saved-articles") private var saved = ""
    @State private var savedOnly = false
    @State private var articles: [Article] = []
    @State private var catalogError = false

    private var bookmarks: Set<String> { Set(saved.split(separator: "|").map(String.init)) }
    private var filtered: [Article] {
        articles.filter {
            (!savedOnly || bookmarks.contains($0.id)) &&
            (query.isEmpty || ($0.topic + " " + $0.title).localizedCaseInsensitiveContains(query))
        }
    }

    var body: some View {
        TabView {
            ReaderPage(localArticle: nil)
                .tabItem { Label("Aktuell", systemImage: "newspaper") }
            NavigationStack {
                List {
                    Toggle("Nur gemerkte Beiträge", isOn: $savedOnly)
                    if catalogError {
                        Text("Die mitgelieferte Ausgabe konnte nicht geladen werden.")
                    } else if filtered.isEmpty {
                        Text(savedOnly && query.isEmpty ? "Hier erscheinen deine gemerkten Beiträge." : "Keine passenden Beiträge gefunden.")
                    }
                    ForEach(filtered) { article in
                        HStack {
                            NavigationLink {
                                ReaderPage(localArticle: article.id)
                                    .navigationTitle(article.topic)
                                    .navigationBarTitleDisplayMode(.inline)
                            } label: {
                                VStack(alignment: .leading, spacing: 5) {
                                    Text(article.topic).font(.caption).foregroundStyle(.secondary)
                                    Text(article.title).font(.system(.headline, design: .serif))
                                }
                                .padding(.vertical, 4)
                            }
                            Button {
                                var values = bookmarks
                                if values.contains(article.id) { values.remove(article.id) }
                                else { values.insert(article.id) }
                                saved = values.sorted().joined(separator: "|")
                            } label: {
                                Image(systemName: bookmarks.contains(article.id) ? "bookmark.fill" : "bookmark")
                                    .frame(minWidth: 44, minHeight: 44)
                            }
                            .buttonStyle(.borderless)
                            .accessibilityLabel(bookmarks.contains(article.id) ? "Lesezeichen entfernen" : "Beitrag merken")
                        }
                    }
                }
                .navigationTitle("Offline-Ausgabe")
                .searchable(text: $query, prompt: "Beiträge durchsuchen")
            }
            .tabItem { Label("Offline lesen", systemImage: "books.vertical") }
        }
        .tint(Color(red: 0.53, green: 0.19, blue: 0.15))
        .task {
            do {
                guard let url = Bundle.main.url(forResource: "artikel", withExtension: "json") else { throw CocoaError(.fileNoSuchFile) }
                articles = try JSONDecoder().decode([Article].self, from: Data(contentsOf: url))
            } catch { catalogError = true }
        }
    }
}

struct ReaderPage: View {
    let localArticle: String?
    @State private var failed = false
    @State private var attempt = 0

    var body: some View {
        if failed {
            VStack(spacing: 16) {
                Image(systemName: "newspaper").font(.largeTitle)
                Text(localArticle == nil ? "Die Online-Ausgabe ist gerade nicht erreichbar." : "Dieser Beitrag konnte nicht geöffnet werden.")
                    .multilineTextAlignment(.center)
                if localArticle == nil { Text("Unter „Offline lesen“ findest du die mitgelieferte Ausgabe.").font(.callout) }
                Button("Erneut versuchen") { attempt += 1; failed = false }
            }.padding()
        } else {
            NewspaperWebView(article: localArticle, onError: { failed = true }).id(attempt)
        }
    }
}

struct NewspaperWebView: UIViewRepresentable {
    let article: String?
    let onError: () -> Void
    static let home = URL(string: "https://tageszeitung.duckdns.org/")!

    func makeCoordinator() -> Coordinator { Coordinator(onError: onError) }
    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView()
        view.navigationDelegate = context.coordinator
        if let article {
            if let url = Bundle.main.url(forResource: article, withExtension: "html") {
                view.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
            } else { DispatchQueue.main.async { onError() } }
        } else { view.load(URLRequest(url: Self.home)) }
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        let onError: () -> Void
        init(onError: @escaping () -> Void) { self.onError = onError }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if url.isFileURL || url.absoluteString == "about:blank" ||
                (url.scheme == "https" && url.host == NewspaperWebView.home.host) {
                decisionHandler(.allow)
            } else {
                decisionHandler(.cancel)
                if action.navigationType == .linkActivated && ["https","http"].contains(url.scheme ?? "") {
                    UIApplication.shared.open(url)
                }
            }
        }
        func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { onError() }
        }
        func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code != NSURLErrorCancelled { onError() }
        }
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { onError() }
    }
}
