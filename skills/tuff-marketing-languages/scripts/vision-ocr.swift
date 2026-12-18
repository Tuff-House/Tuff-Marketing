// OCR one image with Apple Vision (macOS 13+, no install needed). Prints one recognised line per line.
//
// Usage: swift scripts/vision-ocr.swift <image.png> [ar-SA,en-US]
//        swift scripts/vision-ocr.swift --list          (the recognition languages this Mac supports)
// For many frames, compile once instead of letting each `swift` run compile it:
//        swiftc -O scripts/vision-ocr.swift -o vision-ocr && ./vision-ocr frame.png ar-SA,en-US
// frame-pairs.mjs uses it with --ocr-cmd "swift <skill>/scripts/vision-ocr.swift {img} ar-SA,en-US".
// Exit: 0 ok (no text prints nothing), 1 the image could not be read, 2 bad usage.
import Foundation
import Vision

let args = Array(CommandLine.arguments.dropFirst())
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate

func fail(_ message: String, _ code: Int32) -> Never {
	FileHandle.standardError.write("\(message)\n".data(using: .utf8)!)
	exit(code)
}

if args.first == "--list" {
	let langs = (try? request.supportedRecognitionLanguages()) ?? []
	print(langs.joined(separator: " "))
	exit(0)
}
guard let path = args.first, !path.hasPrefix("--") else {
	fail("usage: swift vision-ocr.swift <image> [ar-SA,en-US] | --list", 2)
}
guard FileManager.default.fileExists(atPath: path) else { fail("not found: \(path)", 1) }

let wanted = args.count > 1 ? args[1].split(separator: ",").map(String.init) : ["en-US"]
let supported = (try? request.supportedRecognitionLanguages()) ?? []
let missing = wanted.filter { !supported.contains($0) }
if !missing.isEmpty {
	fail("not supported on this Mac: \(missing.joined(separator: ", ")); see --list", 2)
}
request.recognitionLanguages = wanted
request.usesLanguageCorrection = true

do {
	try VNImageRequestHandler(url: URL(fileURLWithPath: path)).perform([request])
} catch {
	fail("could not read \(path): \(error.localizedDescription)", 1)
}
for observation in request.results ?? [] {
	if let best = observation.topCandidates(1).first { print(best.string) }
}
