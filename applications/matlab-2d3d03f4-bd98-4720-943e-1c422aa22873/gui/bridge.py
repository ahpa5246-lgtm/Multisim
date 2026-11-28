from PySide6.QtCore import QObject, Slot
from core.parser import Parser

class UIBridge(QObject):
    """Provides real-time signal-slot synchronization between the IDE components and the numerical engine."""
    def __init__(self, ide, engine):
        super().__init__()
        self.ide = ide
        self.engine = engine
        self.parser = Parser()
        self.ide.command_window.commandEntered.connect(self.handle_command)

    @Slot(str)
    def handle_command(self, command):
        """Receives command from the Command Window, executes via engine, and updates UI state."""
        try:
            ast_node = self.parser.parse(command)
            result = self.engine.execute(ast_node)
            self.update_ui()
            if result is not None:
                self.ide.command_window.append(f'ans = {result}')
        except Exception as e:
            self.ide.command_window.append(f'Error: {str(e)}')

    def update_ui(self):
        """Synchronizes the workspace browser with the current symbol table state."""
        symbols_info = self.engine.symbol_table.get_info()
        self.ide.workspace.update_workspace(symbols_info)