import Foundation
import SwiftUI
import Capacitor
import WebKit

public struct CapacitorView: UIViewControllerRepresentable {
    var shouldOpenSignIn = false

    public final class Coordinator {
        fileprivate var openedSignIn = false
    }

    public func makeCoordinator() -> Coordinator { Coordinator() }

    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CAPBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {
        guard shouldOpenSignIn, !context.coordinator.openedSignIn,
              let url = URL(string: "https://picheapp.com/entrar") else { return }
        vc.loadViewIfNeeded()
        guard let webView = vc.bridge?.webView else { return }
        context.coordinator.openedSignIn = true
        webView.load(URLRequest(url: url))
    }
}
