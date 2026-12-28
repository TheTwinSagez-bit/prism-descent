import XCTest

// A finger outside the page, for tests/iphone/hand.js: it carries out small command files (a simulator's programs can read the Mac's
// own folders) in any app of the simulator, Apple's share sheet and Messages for example. What to do and what must come out is
// written there, in one place; nothing here knows the game.
//   /tmp/pd-hand/<n>.cmd  { "app": "com.apple.MobileSMS", "do": "tap", "kind": "button", "text": "Send" }   ->   <n>.out
final class Hand: XCTestCase {
  let box = "/tmp/pd-hand"
  let kinds: [String: XCUIElement.ElementType] = ["button": .button, "link": .link, "cell": .cell, "field": .textField, "text": .staticText, "view": .textView, "image": .image, "web": .webView, "other": .other]

  @MainActor func testHand() throws {
    continueAfterFailure = true
    let files = FileManager.default, end = Date().addingTimeInterval(45 * 60)
    var n = 1
    files.createFile(atPath: box + "/ready", contents: Data())
    while Date() < end {
      guard let d = files.contents(atPath: "\(box)/\(n).cmd"), let c = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else {
        RunLoop.current.run(until: Date().addingTimeInterval(0.1)); continue
      }
      if c["do"] as? String == "end" { return }
      let out = act(c), part = "\(box)/\(n).part"
      try? JSONSerialization.data(withJSONObject: out).write(to: URL(fileURLWithPath: part))
      try? files.moveItem(atPath: part, toPath: "\(box)/\(n).out")
      n += 1
    }
  }

  @MainActor func act(_ c: [String: Any]) -> [String: Any] {
    let app = XCUIApplication(bundleIdentifier: c["app"] as? String ?? "com.apple.springboard"), what = c["do"] as? String ?? "", wait = c["wait"] as? Double ?? 10
    switch what {
    case "launch": app.launch(); return ["state": Int(app.state.rawValue)]
    case "activate": app.activate(); return ["state": Int(app.state.rawValue)]
    case "end app": app.terminate(); return ["state": Int(app.state.rawValue)]
    case "state": _ = app.wait(for: .runningForeground, timeout: wait); return ["state": Int(app.state.rawValue)]
    case "tree": return ["tree": app.state == .runningForeground ? app.debugDescription : "label: 'not in front, state \(app.state.rawValue)'"]
    case "touch": // whole fingers, several at once: [[x, y, second], …] each, in points of the screen (Fingers.m)
      guard let f = c["fingers"] as? [[[NSNumber]]], !f.isEmpty, !f.contains(where: { $0.isEmpty }) else { return ["error": "no fingers"] }
      return ["error": PDFingers(f, c["turned"] as? Int ?? 1) ?? ""]
    case "able": return ["able": PDAble()]
    case "picture": do { try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: box + "/picture.png")); return [:] } catch { return ["error": "\(error)"] }
    case "pinch": app.webViews.firstMatch.pinch(withScale: CGFloat(c["scale"] as? Double ?? 2), velocity: CGFloat(c["velocity"] as? Double ?? 1)); return [:] // two fingers as XCTest itself draws them
    case "turn": XCUIDevice.shared.orientation = c["to"] as? String == "left" ? .landscapeLeft : .portrait; return [:]
    case "at": app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: c["x"] as? Double ?? 0, dy: c["y"] as? Double ?? 0)).tap(); return [:]
    default: break
    }
    // the others are about one element: by its label (the whole of it, a part, its beginning) or by its identifier. (Looking into an
    // app that is not in front ends the whole test after a minute)
    guard app.wait(for: .runningForeground, timeout: wait) else { return ["found": false, "state": Int(app.state.rawValue)] }
    let text = c["text"] as? String ?? "", by = c["by"] as? String ?? "label"
    let like = by == "id" ? "identifier == %@" : by == "has" ? "label CONTAINS[c] %@" : by == "begins" ? "label BEGINSWITH[c] %@" : "label ==[c] %@"
    let all = app.descendants(matching: kinds[c["kind"] as? String ?? ""] ?? .any), found = text.isEmpty ? all : all.matching(NSPredicate(format: like, text))
    let e = found.element(boundBy: c["nth"] as? Int ?? 0)
    guard e.waitForExistence(timeout: wait) else { return ["found": false] }
    let f = e.frame, out: [String: Any] = ["found": true, "label": e.label, "id": e.identifier, "value": "\(e.value ?? "")", "enabled": e.isEnabled, "count": found.count, "frame": [f.minX, f.minY, f.width, f.height].map { $0.isFinite ? Double($0) : -1 }]
    let middle = e.coordinate(withNormalizedOffset: CGVector(dx: c["dx"] as? Double ?? 0.5, dy: c["dy"] as? Double ?? 0.5))
    switch what {
    case "tap": if e.isHittable && c["dx"] == nil && c["dy"] == nil { e.tap() } else { middle.tap() }
    case "press": middle.press(forDuration: c["secs"] as? Double ?? 1.2)
    case "type": e.typeText(c["keys"] as? String ?? "")
    default: break
    }
    return out
  }
}
