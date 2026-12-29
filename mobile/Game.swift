import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let screen = UIWindow(frame: UIScreen.main.bounds)
        screen.rootViewController = GameController()
        screen.makeKeyAndVisible()
        window = screen
        return true
    }
}

final class GameController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private let page = Bundle.main.url(forResource: "index", withExtension: "html")!
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "seaExport")
        let game = WKWebView(frame: .zero, configuration: config)
        game.navigationDelegate = self
        game.allowsLinkPreview = false
        game.scrollView.contentInsetAdjustmentBehavior = .never
        game.scrollView.bounces = false
        game.scrollView.isScrollEnabled = false
        game.isOpaque = false
        game.backgroundColor = UIColor(red: 0.03, green: 0.18, blue: 0.20, alpha: 1)
        view = game
        game.loadFileURL(page, allowingReadAccessTo: page)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.standardizedFileURL.path == page.standardizedFileURL.path &&
                        action.request.url?.isFileURL == true ? .allow : .cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.name == "seaExport",
              let payload = message.body as? [String: String], let ext = payload["ext"],
              ["json", "png"].contains(ext), let b64 = payload["data"], b64.utf8.count <= 10000000,
              let data = Data(base64Encoded: b64), presentedViewController == nil else { return }
        let name = "渡海之前-\(Int(Date().timeIntervalSince1970)).\(ext)"
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do {
            try data.write(to: file, options: .atomic)
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: file) }
            present(sheet, animated: true)
        } catch {
            let alert = UIAlertController(title: "文件导出失败", message: error.localizedDescription, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "好", style: .default))
            present(alert, animated: true)
        }
    }
}
