cmake_minimum_required(VERSION 3.10)
project(OpenMatrixCore LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(Eigen3 3.3 REQUIRED NO_MODULE)

include_directories(${EIGEN3_INCLUDE_DIR})

add_library(OpenMatrixEngine SHARED 
    src/engine.cpp 
    src/parser.cpp 
    src/symbol_table.cpp
)

target_link_libraries(OpenMatrixEngine Eigen3::Eigen)

install(TARGETS OpenMatrixEngine LIBRARY DESTINATION lib)