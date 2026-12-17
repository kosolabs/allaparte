import MultipeerConnectivity
import WebKit

/// Finds ensembles shared from iPads and iPhones nearby, over Bluetooth and
/// peer-to-peer Wi-Fi, so musicians needn't join the same network. A device
/// announces an ensemble only while its Share dialog is open, and the
/// announcement carries the ensemble's link, as public as the QR code on its
/// screen.
///
/// The web app asks with `{ advertise: { name, link } | null }` and
/// `{ browse: true | false }`, and hears what's found from a
/// `nearbyensembles` event listing `{ name, link }`.
final class Nearby: NSObject {
    private static let service = "allaparte-ens"
    /// Bonjour records keep each value under 255 bytes.
    private static let maxNameLength = 100

    weak var webView: WKWebView?
    private let peer = MCPeerID(displayName: UUID().uuidString)
    private var advertiser: MCNearbyServiceAdvertiser?
    private var browser: MCNearbyServiceBrowser?
    private var found: [Int: [String: String]] = [:]
}

extension Nearby: WKScriptMessageHandler {
    func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        guard let body = message.body as? [String: Any] else { return }
        if body.keys.contains("advertise") {
            advertise(body["advertise"] as? [String: String])
        }
        if let browse = body["browse"] as? Bool {
            browse ? startBrowsing() : stopBrowsing()
        }
    }

    private func advertise(_ ensemble: [String: String]?) {
        advertiser?.stopAdvertisingPeer()
        advertiser = nil
        guard let name = ensemble?["name"], let link = ensemble?["link"] else { return }
        let info = ["name": String(name.prefix(Self.maxNameLength)), "link": link]
        let advertiser = MCNearbyServiceAdvertiser(
            peer: peer, discoveryInfo: info, serviceType: Self.service
        )
        advertiser.delegate = self
        advertiser.startAdvertisingPeer()
        self.advertiser = advertiser
    }

    private func startBrowsing() {
        stopBrowsing()
        let browser = MCNearbyServiceBrowser(peer: peer, serviceType: Self.service)
        browser.delegate = self
        browser.startBrowsingForPeers()
        self.browser = browser
    }

    private func stopBrowsing() {
        browser?.stopBrowsingForPeers()
        browser = nil
        found = [:]
        report()
    }

    private func report() {
        let ensembles = found.values.sorted { ($0["name"] ?? "") < ($1["name"] ?? "") }
        guard let data = try? JSONSerialization.data(withJSONObject: ensembles),
              let json = String(data: data, encoding: .utf8)
        else { return }
        webView?.evaluateJavaScript(
            "window.dispatchEvent(new CustomEvent('nearbyensembles', { detail: \(json) }))"
        )
    }
}

/// Announcing needs no connection, so invitations, which nothing sends, are
/// declined.
extension Nearby: MCNearbyServiceAdvertiserDelegate {
    nonisolated func advertiser(
        _ advertiser: MCNearbyServiceAdvertiser,
        didReceiveInvitationFromPeer peerID: MCPeerID,
        withContext context: Data?,
        invitationHandler: @escaping (Bool, MCSession?) -> Void
    ) {
        invitationHandler(false, nil)
    }
}

extension Nearby: MCNearbyServiceBrowserDelegate {
    nonisolated func browser(
        _ browser: MCNearbyServiceBrowser,
        foundPeer peerID: MCPeerID,
        withDiscoveryInfo info: [String: String]?
    ) {
        guard let info, info["name"] != nil, info["link"] != nil else { return }
        let key = peerID.hash
        Task { @MainActor in
            found[key] = info
            report()
        }
    }

    nonisolated func browser(_ browser: MCNearbyServiceBrowser, lostPeer peerID: MCPeerID) {
        let key = peerID.hash
        Task { @MainActor in
            found[key] = nil
            report()
        }
    }
}
