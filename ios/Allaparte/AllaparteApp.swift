import SwiftUI

@main
struct AllaparteApp: App {
    private static let home: URL = {
        #if DEBUG
        if let address = ProcessInfo.processInfo.environment["ALLAPARTE_URL"] {
            return URL(string: address)!
        }
        #endif
        return URL(string: "https://app.allaparte.com")!
    }()

    var body: some Scene {
        WindowGroup {
            WebAppView(url: Self.home)
                .ignoresSafeArea()
        }
    }
}
