CXX ?= g++
CXXFLAGS ?= -O3 -std=c++17 -Wall -Wextra
TARGET := build/witty_solver
SOURCE := src/witty_solver.cpp

.PHONY: all demo test web clean

all: $(TARGET)

$(TARGET): $(SOURCE)
	@mkdir -p build
	$(CXX) $(CXXFLAGS) $(SOURCE) -o $(TARGET)

demo: $(TARGET)
	./$(TARGET) position 000250004 322 222

test: $(TARGET)
	python3 tests/regression.py
	node --test tests/*.test.mjs

web: $(TARGET)
	node server.mjs

clean:
	rm -f $(TARGET)
