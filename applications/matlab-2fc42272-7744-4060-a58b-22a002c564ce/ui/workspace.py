from PySide6.QtWidgets import QListWidget, QListWidgetItem, QVBoxLayout, QWidget, QLabel
from PySide6.QtCore import Qt, QTimer

class WorkspaceInspector(QWidget):
    def __init__(self, engine):
        super().__init__()
        self.engine = engine
        self.layout = QVBoxLayout(self)
        self.label = QLabel('Workspace Variables')
        self.layout.addWidget(self.label)
        self.list_widget = QListWidget()
        self.layout.addWidget(self.list_widget)
        
        self.refresh_timer = QTimer()
        self.refresh_timer.timeout.connect(self.update_workspace)
        self.refresh_timer.start(1000)

    def update_workspace(self):
        current_items = {self.list_widget.item(i).text().split(':')[0].strip() for i in range(self.list_widget.count())}
        new_variables = self.engine.list_variables()
        
        if set(new_variables) != current_items:
            self.list_widget.clear()
            for var_name in new_variables:
                try:
                    value = self.engine.get_variable(var_name)
                    display_str = f"{var_name} : {type(value).__name__} = {value}"
                    self.list_widget.addItem(QListWidgetItem(display_str))
                except Exception:
                    pass