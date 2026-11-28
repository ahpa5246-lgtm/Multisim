from PySide6.QtWidgets import QMainWindow, QSplitter, QTextEdit, QTreeWidget, QTreeWidgetItem, QVBoxLayout, QWidget, QHeaderView
from PySide6.QtCore import Qt, Signal, Slot
from PySide6.QtGui import QTextBlockFormat

class CommandWindow(QTextEdit):
    commandEntered = Signal(str)
    def __init__(self):
        super().__init__()
        self.setPlaceholderText('>> Enter commands here...')
        self.setStyleSheet('font-family: monospace; font-size: 12px; background-color: #1e1e1e; color: #d4d4d4;')
        self.setAcceptRichText(False)

    def keyPressEvent(self, event):
        if event.key() in (Qt.Key_Enter, Qt.Key_Return):
            cursor = self.textCursor()
            cursor.movePosition(cursor.End)
            block_text = cursor.block().text()
            text = block_text.replace('>> ', '').strip()
            if text:
                self.commandEntered.emit(text)
        super().keyPressEvent(event)
        self.moveCursor(self.textCursor().End)

class WorkspaceBrowser(QTreeWidget):
    def __init__(self):
        super().__init__()
        self.setHeaderLabels(['Name', 'Size', 'Class'])
        self.header().setSectionResizeMode(QHeaderView.Stretch)
        self.setAlternatingRowColors(True)

    def update_workspace(self, symbols_info):
        self.clear()
        for name, info in symbols_info.items():
            item = QTreeWidgetItem([name, str(info.get('size')), info.get('class', 'unknown')])
            self.addTopLevelItem(item)

class OpenMatrixIDE(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle('OpenMatrix IDE')
        self.resize(1280, 800)
        self.splitter = QSplitter(Qt.Horizontal)
        
        self.command_window = CommandWindow()
        self.editor = QTextEdit()
        self.editor.setPlaceholderText('Script Editor...')
        self.workspace = WorkspaceBrowser()

        self.right_splitter = QSplitter(Qt.Vertical)
        self.right_splitter.addWidget(self.editor)
        self.right_splitter.addWidget(self.workspace)
        self.right_splitter.setStretchFactor(0, 3)
        self.right_splitter.setStretchFactor(1, 1)

        self.splitter.addWidget(self.command_window)
        self.splitter.addWidget(self.right_splitter)
        self.splitter.setStretchFactor(0, 2)
        self.splitter.setStretchFactor(1, 1)

        self.setCentralWidget(self.splitter)

    def refresh_workspace(self, symbols_info):
        self.workspace.update_workspace(symbols_info)

    def append_output(self, text):
        self.command_window.append(str(text))
        self.command_window.moveCursor(self.command_window.textCursor().End)