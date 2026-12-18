import SwiftUI
import Capacitor
import AuthenticationServices

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            PicheaStartView()
                .onOpenURL { url in
                    SceneDelegateProxy.shared.handle(openURL: url)
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    SceneDelegateProxy.shared.handle(userActivity: activity)
                }
        }
    }
}

private struct PicheaStartView: View {
    @AppStorage("pichea.didFinishWelcome") private var didFinishWelcome = false
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var showsOpening = true
    @State private var logoAtRest = false
    @State private var showsPrivacy = false
    @State private var shouldOpenSignIn = false
    @StateObject private var appleLogin = AppleLoginCoordinator()
    @AccessibilityFocusState private var welcomeHeadingFocused: Bool

    private var isCoveringApp: Bool { showsOpening || !didFinishWelcome }
    private static let appleLoginEnabled = Bundle.main.object(forInfoDictionaryKey: "PicheaNativeAppleLoginEnabled") as? Bool == true
    private var canOfferAppleLogin: Bool { Self.appleLoginEnabled && appleLogin.isServiceEnabled }
    private static let privacyPolicy = URL(string: "https://picheapp.com/privacidad")!

    var body: some View {
        ZStack {
            CapacitorView(shouldOpenSignIn: shouldOpenSignIn, appleLogin: appleLogin)
                .background(Color.black.ignoresSafeArea())
                .accessibilityHidden(isCoveringApp)
                .allowsHitTesting(!isCoveringApp)
                .safeAreaInset(edge: .bottom, spacing: 0) {
                    if canOfferAppleLogin && !isCoveringApp && appleLogin.isLoginPage {
                        appleSignInButton
                            .frame(maxWidth: 460)
                            .padding(.horizontal, 20)
                            .padding(.vertical, 12)
                            .frame(maxWidth: .infinity)
                            .background(Color.black)
                    }
                }

            if showsOpening {
                ZStack {
                    Color.black.ignoresSafeArea()
                    Image("OpeningLogo")
                        .resizable()
                        .scaledToFit()
                        .frame(maxWidth: 450)
                        .padding(.horizontal, 20)
                        .scaleEffect(reduceMotion || logoAtRest ? 1 : 0.93)
                        .opacity(reduceMotion || logoAtRest ? 1 : 0.35)
                        .accessibilityHidden(true)
                }
                .accessibilityHidden(true)
                .task { await playOpening() }
            } else if !didFinishWelcome {
                welcome
            }
        }
        .background(Color.black.ignoresSafeArea())
        .task(id: scenePhase) {
            if Self.appleLoginEnabled && scenePhase == .active {
                await appleLogin.checkAvailability()
            }
        }
        .sheet(isPresented: $showsPrivacy) { privacy }
        .onChange(of: appleLogin.didSignIn) { didSignIn in
            if didSignIn { didFinishWelcome = true }
        }
        .alert("No pudimos iniciar sesión con Apple", isPresented: $appleLogin.showsSignInError) {
            Button("Cerrar", role: .cancel) {}
        } message: {
            Text("Vuelve a intentarlo o entra con tu correo.")
        }
    }

    private var welcome: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            ScrollView {
                VStack(spacing: 20) {
                    Image("OpeningLogo")
                        .resizable()
                        .scaledToFit()
                        .frame(maxWidth: 220)
                        .accessibilityHidden(true)
                    Text("Bienvenido a PICHEA")
                        .font(.largeTitle.bold())
                        .accessibilityAddTraits(.isHeader)
                        .accessibilityFocused($welcomeHeadingFocused)
                    Text("Explora negocios, eventos y lugares de Puerto Rico. Puedes empezar sin crear una cuenta.")
                        .font(.body)
                        .foregroundStyle(Color.white.opacity(0.82))
                    VStack(spacing: 12) {
                        if canOfferAppleLogin { appleSignInButton }
                        Button {
                            shouldOpenSignIn = true
                            didFinishWelcome = true
                        } label: {
                            Text("Iniciar sesión").bold().frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(Color(red: 0.77, green: 0.08, blue: 0.15))
                        Button {
                            didFinishWelcome = true
                        } label: {
                            Text("Continuar como invitado").bold().frame(maxWidth: .infinity, minHeight: 44)
                        }
                        .buttonStyle(.bordered)
                        .tint(.white)
                        Button {
                            showsPrivacy = true
                        } label: {
                            Text("Privacidad y tus datos").underline().frame(minHeight: 44)
                        }
                        .tint(.white)
                    }
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: 460)
                .padding(24)
                .frame(maxWidth: .infinity)
            }
        }
        .foregroundStyle(.white)
        .onAppear { welcomeHeadingFocused = true }
        .accessibilityIdentifier("pichea-first-welcome")
    }

    private var appleSignInButton: some View {
        SignInWithAppleButton(.signIn, onRequest: appleLogin.configure, onCompletion: appleLogin.complete)
            .signInWithAppleButtonStyle(.white)
            .frame(height: 54)
            .disabled(!appleLogin.isFirstPartyReady || appleLogin.isExchanging)
    }

    private var privacy: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    privacyPoint("Tu cuenta", "Usamos tu correo y nombre para gestionar tu cuenta. Puedes explorar como invitado sin registrarte.")
                    privacyPoint("Tu ubicación", "Solo la pedimos cuando eliges una función como «Cerca de mí». Puedes seguir explorando si no das permiso.")
                    privacyPoint("Dirección de entrega", "Si escribes una dirección para pedir entrega, se comparte con el negocio que prepara tu pedido.")
                    privacyPoint("Tu control", "En Perfil → Ajustes puedes solicitar que eliminemos tu cuenta.")
                    Link("Leer la política de privacidad", destination: Self.privacyPolicy)
                        .underline()
                        .frame(minHeight: 44)
                }
                .frame(maxWidth: 520, alignment: .leading)
                .padding(24)
                .frame(maxWidth: .infinity)
            }
            .navigationTitle("Privacidad y tus datos")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Cerrar") { showsPrivacy = false }
                }
            }
        }
        .preferredColorScheme(.dark)
    }

    private func privacyPoint(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.headline).accessibilityAddTraits(.isHeader)
            Text(detail)
        }
    }

    @MainActor
    private func playOpening() async {
        if reduceMotion {
            showsOpening = false
            return
        }
        withAnimation(.easeOut(duration: 0.37)) { logoAtRest = true }
        do {
            try await Task.sleep(nanoseconds: 760_000_000)
            withAnimation(.easeOut(duration: 0.15)) { showsOpening = false }
        } catch {
            // SwiftUI can cancel this when the view disappears.
        }
    }
}
