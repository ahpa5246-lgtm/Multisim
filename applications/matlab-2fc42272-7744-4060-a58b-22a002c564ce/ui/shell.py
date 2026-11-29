from PySide6.QtWidgets import QTextEdit, QVBoxLayout, QWidget
from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QKeyEvent, QTextCursor
import sys

class CommandShell(QTextEdit):
    command_submitted = Signal(str)

    def __init__(self, engine, parser):
        super().__init__()
        self.engine = engine
        self.parser = parser
        self.setAcceptRichText(False)
        self.setPlaceholderText('>> ')
        self.setStyleSheet('font-family: Consolas, monospace; background-color: #1e1e1e; color: #d4d4d4;')
        self.insertPlainText('>> ')

    def keyPressEvent(self, event: QKeyEvent):
        if event.key() in (Qt.Key_Return, Qt.Key_Enter):
            cursor = self.textCursor()
            cursor.movePosition(QTextCursor.End)
            text = self.toPlainText()
            lines = text.split('>> ')
            last_line = lines[-1].strip()
            
            if last_line:
                try:
                    result = self.parser.parse(last_line)
                    if result is not None:
                        self.append(str(result))
                except Exception as e:
                    self.append(f'Error: {str(e)}')
            
            self.append('>> ')
            self.moveCursor(QTextCursor.End)
        else:
            super().keyPressEvent(event)

    def append(self, text):
        cursor = self.textCursor()
        cursor.movePosition(QTextCursor.End)
        cursor.insertText(text + '\n')
        self.setTextCursor(cursor)