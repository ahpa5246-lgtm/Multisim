% Run in MATLAB with Control System Toolbox to produce comparison evidence.
t = (0:100)' * 0.05;
y = step(tf(1, [1 1]), t);
writetable(table(t, y, 'VariableNames', {'time_s', 'response'}), 'matlab-reference.csv');
figure('Visible', 'off');
plot(t, y, 'LineWidth', 1.5);
xlabel('Time (s)');
ylabel('Response');
title(['Unit step response · MATLAB ' version('-release')]);
grid on;
exportgraphics(gcf, 'matlab-reference.png');
close(gcf);
