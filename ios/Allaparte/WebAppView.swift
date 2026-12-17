import SwiftUI
import WebKit

/// A link to the app, such as an ensemble's, each time it opens the app,
/// so opening the same one again still loads it.
struct OpenedLink: Equatable {
    let url: URL
    private let id = UUID()

    init(url: URL) {
        self.url = url
    }
}

struct WebAppView: UIViewRepresentable {
    let home: URL
    let link: OpenedLink?

    func makeCoordinator() -> WebAppCoordinator {
        WebAppCoordinator(home: home)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.limitsNavigationsToAppBoundDomains =
            Bundle.main.object(forInfoDictionaryKey: "WKAppBoundDomains") != nil
        configuration.userContentController.add(context.coordinator.nearby, name: "nearby")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        context.coordinator.nearby.webView = webView
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        let pencil = UIPencilInteraction()
        pencil.delegate = context.coordinator
        webView.addInteraction(pencil)
        #if DEBUG
        webView.isInspectable = true
        #endif
        webView.load(URLRequest(url: link?.url ?? home))
        context.coordinator.link = link
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        guard let link, link != context.coordinator.link else { return }
        context.coordinator.link = link
        webView.load(URLRequest(url: link.url))
    }
}

final class WebAppCoordinator: NSObject {
    private let home: URL
    /// The last link the app was opened with, once the web view has loaded it.
    var link: OpenedLink?
    let nearby = Nearby()

    init(home: URL) {
        self.home = home
    }
}

/// A web view only runs service workers, which open the app offline, when
/// it's limited to the app's own domains, listed under `WKAppBoundDomains`
/// in the Release build. Pages elsewhere then don't open in it.
extension WebAppCoordinator: WKNavigationDelegate {
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url,
              webView.configuration.limitsNavigationsToAppBoundDomains,
              navigationAction.targetFrame?.isMainFrame == true,
              url.host() != home.host()
        else { return .allow }
        await UIApplication.shared.open(url)
        return .cancel
    }
}

/// Safari doesn't tell web pages when the Pencil is double-tapped, so the
/// shell does, with the action the musician chose in iPad Settings.
extension WebAppCoordinator: UIPencilInteractionDelegate {
    func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
        guard let webView = interaction.view as? WKWebView,
              let action = webAction(for: UIPencilInteraction.preferredTapAction)
        else { return }
        webView.evaluateJavaScript(
            "window.dispatchEvent(new CustomEvent('pencildoubletap', { detail: '\(action)' }))"
        )
    }

    private func webAction(for action: UIPencilPreferredAction) -> String? {
        switch action {
        case .switchEraser: "eraser"
        case .switchPrevious: "previous"
        case .showColorPalette, .showInkAttributes: "palette"
        default: nil
        }
    }
}

/// The shell has a single window, so links that ask for a new one, such as
/// the editor, open in the default browser.
extension WebAppCoordinator: WKUIDelegate {
    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = navigationAction.request.url {
            UIApplication.shared.open(url)
        }
        return nil
    }
}
