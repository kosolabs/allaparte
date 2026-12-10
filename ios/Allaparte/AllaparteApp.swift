import SwiftUI

@main
struct AllaparteApp: App {
    #if DEBUG
    private static let home = developmentServer()
    #else
    private static let home = URL(string: "https://app.allaparte.com")!
    #endif

    var body: some Scene {
        WindowGroup {
            WebAppView(url: Self.home)
                .ignoresSafeArea()
        }
    }
}

#if DEBUG
extension AllaparteApp {
    /// Xcode passes the address only when it launches the app, so the app
    /// keeps it for when it's opened from the Home Screen.
    private static func developmentServer() -> URL {
        let key = "ALLAPARTE_URL"
        if let address = ProcessInfo.processInfo.environment[key] {
            UserDefaults.standard.set(address, forKey: key)
        }
        let address = UserDefaults.standard.string(forKey: key) ?? "http://localhost:5180"
        return URL(string: address)!
    }
}
#endif
