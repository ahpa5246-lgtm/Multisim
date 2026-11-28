import sys
from PySide6.QtWidgets import QApplication
from gui.ide import OpenMatrixIDE
from core.engine import NumericalEngine
from core.symbol_table import SymbolTable
from gui.bridge import UIBridge

class OpenMatrixApp:
    def __init__(self):
        self.app = QApplication(sys.argv)
        self.symbol_table = SymbolTable()
        self.engine = NumericalEngine(self.symbol_table)
        self.ide = OpenMatrixIDE()
        self.bridge = UIBridge(self.ide, self.engine)

    def run(self):
        self.ide.show()
        return self.app.exec()

if __name__ == '__main__':
    instance = OpenMatrixApp()
    sys.exit(instance.run())