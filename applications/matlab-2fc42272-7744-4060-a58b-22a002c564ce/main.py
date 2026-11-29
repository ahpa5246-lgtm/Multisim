import sys
from PySide6.QtWidgets import QApplication, QMainWindow, QDockWidget, QVBoxLayout, QWidget, QTextEdit, QListWidget
from PySide6.QtCore import Qt

class OpenMatrixIDE(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle('OpenMatrix Engine - MATLAB Alternative')
        self.resize(1200, 800)

        self.command_window = QTextEdit()
        self.command_window.setPlaceholderText('>> Enter commands here...')
        self.setCentralWidget(self.command_window)

        self.workspace_dock = QDockWidget('Workspace', self)
        self.workspace_list = QListWidget()
        self.workspace_dock.setWidget(self.workspace_list)
        self.addDockWidget(Qt.RightDockWidgetArea, self.workspace_dock)

        self.editor_dock = QDockWidget('Script Editor', self)
        self.editor_widget = QTextEdit()
        self.editor_dock.setWidget(self.editor_widget)
        self.addDockWidget(Qt.BottomDockWidgetArea, self.editor_dock)

if __name__ == '__main__':
    app = QApplication(sys.argv)
    window = OpenMatrixIDE()
    window.show()
    sys.exit(app.exec())