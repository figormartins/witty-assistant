CXX ?= g++
CXXFLAGS ?= -O3 -std=c++17 -Wall -Wextra
EMXX ?= em++
NODE ?= $(shell command -v node)
TARGET := build/witty_solver
SOURCE := src/witty_solver.cpp

.PHONY: all demo test web static test-wasm clean

all: $(TARGET)

$(TARGET): $(SOURCE) src/solver.hpp
	@mkdir -p build
	$(CXX) $(CXXFLAGS) $(SOURCE) -o $(TARGET)

demo: $(TARGET)
	./$(TARGET) position 000250004 322 222

test: $(TARGET)
	python3 tests/regression.py
	$(NODE) --test tests/*.test.mjs

web: $(TARGET)
	$(NODE) server.mjs

static:
	$(NODE) scripts/build-static.mjs
	$(EMXX) src/wasm_bridge.cpp -O3 -std=c++17 -fexceptions --no-entry -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker,node -sEXPORTED_FUNCTIONS='["_analyze_position"]' -sEXPORTED_RUNTIME_METHODS='["ccall"]' -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=33554432 -sMAXIMUM_MEMORY=268435456 -o dist/engine/solver.mjs

test-wasm: $(TARGET)
	$(NODE) --test tests/wasm.check.mjs

clean:
	rm -f $(TARGET)
