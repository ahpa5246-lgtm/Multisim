import numpy as np
import vtk
from PySide6.QtWidgets import QWidget
from vtkmodules.qt.QVTKRenderWindowInteractor import QVTKRenderWindowInteractor

class Plotter(QWidget):
    """VTK-integrated module for rendering 2D and 3D graphical output derived from matrix data."""
    def __init__(self, parent=None):
        super().__init__(parent)
        self.vtk_widget = QVTKRenderWindowInteractor(self)
        self.renderer = vtk.vtkRenderer()
        self.vtk_widget.GetRenderWindow().AddRenderer(self.renderer)
        self.iren = self.vtk_widget.GetRenderWindow().GetInteractor()
        self.renderer.SetBackground(0.1, 0.1, 0.1)

    def plot_2d(self, x, y):
        """Renders 2D line plots using vtkPolyData."""
        points = vtk.vtkPoints()
        for i in range(len(x)):
            points.InsertNextPoint(float(x[i]), float(y[i]), 0.0)

        poly_line = vtk.vtkPolyLine()
        poly_line.GetPointIds().SetNumberOfIds(len(x))
        for i in range(len(x)):
            poly_line.GetPointIds().SetId(i, i)

        cells = vtk.vtkCellArray()
        cells.InsertNextCell(poly_line)

        poly_data = vtk.vtkPolyData()
        poly_data.SetPoints(points)
        poly_data.SetLines(cells)

        mapper = vtk.vtkPolyDataMapper()
        mapper.SetInputData(poly_data)

        actor = vtk.vtkActor()
        actor.SetMapper(mapper)
        actor.GetProperty().SetColor(0.0, 1.0, 0.0)
        actor.GetProperty().SetLineWidth(2.0)

        self.renderer.AddActor(actor)
        self.renderer.ResetCamera()
        self.vtk_widget.GetRenderWindow().Render()

    def clear(self):
        """Clears all actors from the renderer."""
        self.renderer.RemoveAllViewProps()
        self.vtk_widget.GetRenderWindow().Render()