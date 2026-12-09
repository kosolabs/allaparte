import SwiftUI

@main
struct AllaparteApp: App {
    var body: some Scene {
        WindowGroup {
            WebAppView(url: URL(string: "https://app.allaparte.com")!)
                .ignoresSafeArea()
        }
    }
}
