from PySide6.QtWidgets import QWidget, QVBoxLayout
from matplotlib.backends.backend_qt5agg import FigureCanvasQTAgg as FigureCanvas
from matplotlib.figure import Figure
import matplotlib.pyplot as plt

class PlotterWindow(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle('Figure')
        self.layout = QVBoxLayout(self)
        self.figure = Figure()
        self.canvas = FigureCanvas(self.figure)
        self.layout.addWidget(self.canvas)
        self.axes = self.figure.add_subplot(111)

    def plot(self, x, y, label=''):
        self.axes.plot(x, y, label=label)
        self.axes.grid(True)
        self.canvas.draw()

    def clear(self):
        self.axes.clear()
        self.canvas.draw()

    def set_title(self, title):
        self.axes.set_title(title)
        self.canvas.draw()