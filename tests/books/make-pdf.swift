import AppKit
import PDFKit

let here = URL(fileURLWithPath: CommandLine.arguments[1])
let rtf = try NSAttributedString(url: here.appendingPathComponent("book.rtf"), options: [:], documentAttributes: nil)
let output = here.appendingPathComponent("book.pdf")
let info = NSPrintInfo()
info.paperSize = NSSize(width: 420, height: 595)
info.topMargin = 40; info.bottomMargin = 40; info.leftMargin = 40; info.rightMargin = 40
info.jobDisposition = .save
info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = output
let view = NSTextView(frame: NSRect(x: 0, y: 0, width: 340, height: 515))
view.textStorage?.setAttributedString(rtf)
let operation = NSPrintOperation(view: view, printInfo: info)
operation.showsPrintPanel = false
operation.showsProgressPanel = false
operation.run()

let document = PDFDocument(url: output)!
document.documentAttributes = [PDFDocumentAttribute.producerAttribute: "learnbefore tests", PDFDocumentAttribute.creatorAttribute: "learnbefore tests"]
document.write(to: here.appendingPathComponent("book-no-outline.pdf"))
let root = PDFOutline()
for name in ["Chapter One", "Chapter Two", "Chapter Three"] {
    guard let page = (0..<document.pageCount).compactMap({ document.page(at: $0) }).first(where: { $0.string?.contains(name) == true }) else { continue }
    let item = PDFOutline()
    item.label = name
    item.destination = PDFDestination(page: page, at: NSPoint(x: 0, y: page.bounds(for: .mediaBox).height))
    root.insertChild(item, at: root.numberOfChildren)
}
document.outlineRoot = root
document.documentAttributes = [PDFDocumentAttribute.titleAttribute: "Three Old Chapters", PDFDocumentAttribute.producerAttribute: "learnbefore tests", PDFDocumentAttribute.creatorAttribute: "learnbefore tests"]
document.write(to: output)
print(document.pageCount, root.numberOfChildren)
