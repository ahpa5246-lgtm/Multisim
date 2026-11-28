from PySide6.QtWidgets import QMainWindow, QSplitter, QTextEdit, QTreeWidget, QTreeWidgetItem, QVBoxLayout, QWidget, QDockWidget
from PySide6.QtCore import Qt, Signal

class CommandWindow(QTextEdit):
    commandEntered = Signal(str)
    def __init__(self):
        super().__init__()
        self.setPlaceholderText('>> Enter commands here...')
    def keyPressEvent(self, event):
        if event.key() in (Qt.Key_Enter, Qt.Key_Return):
            command = self.toPlainText().splitlines()[-1].replace('>> ', '')
            self.commandEntered.emit(command)
        super().keyPressEvent(event)

class WorkspaceBrowser(QTreeWidget):
    def __init__(self):
        super().__init__()
        self.setHeaderLabels(['Variable', 'Value'])
    def update_workspace(self, symbols):
        self.clear()
        for name, value in symbols.items():
            QTreeWidgetItem(self, [name, str(value)])

class OpenMatrixIDE(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle('OpenMatrix IDE')
        self.resize(1024, 768)
        self.splitter = QSplitter(Qt.Horizontal)
        self.command_window = CommandWindow()
        self.editor = QTextEdit()
        self.editor.setPlaceholderText('Script Editor...')
        self.workspace = WorkspaceBrowser()
        self.right_splitter = QSplitter(Qt.Vertical)
        self.right_splitter.addWidget(self.editor)
        self.right_splitter.addWidget(self.workspace)
        self.splitter.addWidget(self.command_window)
        self.splitter.addWidget(self.right_splitter)
        self.setCentralWidget(self.splitter)
    def refresh_workspace(self, symbols):
        self.workspace.update_workspace(symbols)