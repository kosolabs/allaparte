import AuthenticationServices
import OSLog
import SwiftUI
import WebKit

struct WebAppView: UIViewRepresentable {
    let url: URL

    @Environment(\.webAuthenticationSession) private var webAuthenticationSession

    func makeCoordinator() -> WebAppCoordinator {
        WebAppCoordinator(home: url, webAuthenticationSession: webAuthenticationSession)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.limitsNavigationsToAppBoundDomains =
            Bundle.main.object(forInfoDictionaryKey: "WKAppBoundDomains") != nil
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        let pencil = UIPencilInteraction()
        pencil.delegate = context.coordinator
        webView.addInteraction(pencil)
        #if DEBUG
        webView.isInspectable = true
        #endif
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}
}

final class WebAppCoordinator: NSObject {
    private let home: URL
    private let webAuthenticationSession: WebAuthenticationSession
    private let logger = Logger(subsystem: "com.kosolabs.Allaparte", category: "account")

    init(home: URL, webAuthenticationSession: WebAuthenticationSession) {
        self.home = home
        self.webAuthenticationSession = webAuthenticationSession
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
        guard let url = navigationAction.request.url else { return .allow }
        if opensInSheet(url) {
            Task { await signIn(at: url, in: webView) }
            return .cancel
        }
        guard webView.configuration.limitsNavigationsToAppBoundDomains,
              navigationAction.targetFrame?.isMainFrame == true,
              url.host() != home.host()
        else { return .allow }
        if endsSession(url) {
            Task { await signOut(at: url, in: webView) }
        } else {
            await UIApplication.shared.open(url)
        }
        return .cancel
    }
}

/// Signing in happens in the system's sheet, because iOS doesn't offer
/// passkeys for other sites, such as Google's, inside an app's web view.
/// The sheet can only come back to an HTTPS address, so with a development
/// server signing in stays in the web view. The sheet doesn't share
/// Safari's cookies, so iOS doesn't ask permission before opening it.
extension WebAppCoordinator {
    private func opensInSheet(_ url: URL) -> Bool {
        home.scheme == "https"
            && url.host() == "api.workos.com"
            && url.path() == "/user_management/authorize"
    }

    /// The callback finishes in the web view, which holds the cookie that
    /// `/auth/login` set to match it.
    private func signIn(at signInPage: URL, in webView: WKWebView) async {
        do {
            let callback = try await webAuthenticationSession.authenticate(
                using: signInPage,
                callback: .https(host: home.host()!, path: "/auth/callback"),
                preferredBrowserSession: .ephemeral,
                additionalHeaderFields: [:]
            )
            webView.load(URLRequest(url: callback))
        } catch {
            logger.error("Sign-in didn't finish: \(error)")
            webView.load(URLRequest(url: home))
        }
    }

    private func endsSession(_ url: URL) -> Bool {
        url.host() == "api.workos.com" && url.path() == "/user_management/sessions/logout"
    }

    /// The sheet keeps no cookies, so the shell can end the provider's
    /// session itself, without showing its sign-out page.
    private func signOut(at signOutPage: URL, in webView: WKWebView) async {
        do {
            _ = try await URLSession.shared.data(from: signOutPage)
        } catch {
            logger.error("Sign-out didn't reach the login provider: \(error)")
        }
        webView.load(URLRequest(url: home))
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
