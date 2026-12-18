import Foundation
import SwiftUI
import Capacitor
import WebKit
import AuthenticationServices
import CryptoKit
import UIKit

@MainActor
final class AppleLoginCoordinator: NSObject, ObservableObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    @Published private(set) var isServiceEnabled = false
    @Published private(set) var isFirstPartyReady = false
    @Published private(set) var isLoginPage = false
    @Published private(set) var didSignIn = false
    @Published private(set) var isExchanging = false
    @Published var showsSignInError = false
    private weak var webView: WKWebView?
    private var navigationObservation: NSKeyValueObservation?
    private var rawNonce: String?
    private var inlineController: ASAuthorizationController?
    private weak var inlineAnchor: UIWindow?

    func attach(_ webView: WKWebView) {
        guard self.webView !== webView else { return }
        self.webView = webView
        webView.configuration.userContentController.add(InlineAppleMessageHandler(coordinator: self), name: "picheaInlineApple")
        navigationObservation = webView.observe(\.url, options: [.initial, .new]) { [weak self] observed, _ in
            Task { @MainActor in
                guard let self, self.webView === observed else { return }
                let url = observed.url
                let trusted = Self.isFirstParty(url)
                self.isFirstPartyReady = trusted
                self.isLoginPage = trusted && url?.path == "/entrar"
            }
        }
    }

    func requestInlineSignIn(from message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.name == "picheaInlineApple", message.body as? String == "signIn",
              message.frameInfo.isMainFrame,
              origin.protocol == "https", origin.host == "picheapp.com",
              origin.port == 0 || origin.port == 443,
              let webView, message.webView === webView, Self.isFirstParty(webView.url),
              webView.url?.path == "/entrar",
              Bundle.main.object(forInfoDictionaryKey: "PicheaNativeAppleLoginEnabled") as? Bool == true,
              !isExchanging, inlineController == nil, let anchor = webView.window else { return }
        guard isServiceEnabled else { showsSignInError = true; return }
        let request = ASAuthorizationAppleIDProvider().createRequest()
        configure(request)
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = self
        controller.presentationContextProvider = self
        inlineAnchor = anchor
        inlineController = controller
        controller.performRequests()
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        inlineAnchor ?? ASPresentationAnchor()
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard controller === inlineController else { return }
        inlineController = nil
        guard webView?.url?.path == "/entrar" else { rawNonce = nil; return }
        complete(.success(authorization))
    }

    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard controller === inlineController else { return }
        inlineController = nil
        complete(.failure(error))
    }

    func checkAvailability() async {
        #if targetEnvironment(simulator)
        // This branch is only for simulator layout capture; never part of a device build.
        isServiceEnabled = true
        #else
        guard let endpoint = URL(string: "https://picheapp.com/api/auth/apple-native") else { return }
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 4)
        request.httpShouldHandleCookies = false
        do {
            let (_, response) = try await URLSession.shared.data(for: request)
            guard !Task.isCancelled else { return }
            let http = response as? HTTPURLResponse
            if let http, http.url == endpoint, http.statusCode == 204,
               http.value(forHTTPHeaderField: "X-Pichea-Apple-Login") == "ready" {
                isServiceEnabled = true
            } else {
                isServiceEnabled = false
            }
        } catch {
            if !Task.isCancelled { isServiceEnabled = false }
        }
        #endif
    }

    func configure(_ request: ASAuthorizationAppleIDRequest) {
        let bytes = (0..<32).map { _ in UInt8.random(in: .min ... .max) }
        let raw = bytes.map { String(format: "%02x", $0) }.joined()
        rawNonce = raw
        request.requestedScopes = [.email]
        request.nonce = SHA256.hash(data: Data(raw.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    func complete(_ result: Result<ASAuthorization, Error>) {
        let nonce = rawNonce
        rawNonce = nil
        switch result {
        case .failure(let error):
            if (error as? ASAuthorizationError)?.code != .canceled { showsSignInError = true }
        case .success(let authorization):
            guard let nonce, let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let data = credential.identityToken, let idToken = String(data: data, encoding: .utf8),
                  !idToken.isEmpty, let codeData = credential.authorizationCode,
                  let authorizationCode = String(data: codeData, encoding: .utf8),
                  !authorizationCode.isEmpty, let webView, Self.isFirstParty(webView.url) else {
                showsSignInError = true
                return
            }
            isExchanging = true
            Task { @MainActor in
                defer { isExchanging = false }
                do {
                    let status = try await webView.callAsyncJavaScript(
                        """
                        if (location.origin !== 'https://picheapp.com') return 403;
                        const r = await fetch('/api/auth/apple-native', {
                            method: 'POST', redirect: 'error', credentials: 'same-origin',
                            headers: {'Content-Type':'application/json'},
                            body: JSON.stringify({idToken, nonce, authorizationCode})
                        });
                        return r.status;
                        """,
                        arguments: ["idToken": idToken, "nonce": nonce, "authorizationCode": authorizationCode],
                        in: nil, contentWorld: .defaultClient)
                    guard (status as? NSNumber)?.intValue == 200, Self.isFirstParty(webView.url) else {
                        showsSignInError = true
                        return
                    }
                    didSignIn = true
                    if let home = URL(string: "https://picheapp.com/perfil") {
                        webView.load(URLRequest(url: home))
                    }
                } catch {
                    showsSignInError = true
                }
            }
        }
    }

    private static func isFirstParty(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == "https" && url.host == "picheapp.com" &&
               (url.port == nil || url.port == 443) && url.user == nil && url.password == nil
    }
}

@MainActor
private final class InlineAppleMessageHandler: NSObject, WKScriptMessageHandler {
    private weak var coordinator: AppleLoginCoordinator?

    init(coordinator: AppleLoginCoordinator) {
        self.coordinator = coordinator
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        coordinator?.requestInlineSignIn(from: message)
    }
}

struct CapacitorView: UIViewControllerRepresentable {
    var shouldOpenSignIn = false
    let appleLogin: AppleLoginCoordinator

    final class Coordinator {
        var openedSignIn = false
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        CAPBridgeViewController()
    }

    func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {
        vc.loadViewIfNeeded()
        guard let webView = vc.bridge?.webView else { return }
        appleLogin.attach(webView)
        guard shouldOpenSignIn, !context.coordinator.openedSignIn,
              let url = URL(string: "https://picheapp.com/entrar") else { return }
        context.coordinator.openedSignIn = true
        webView.load(URLRequest(url: url))
    }
}
