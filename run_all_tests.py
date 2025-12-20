"""
Simple test runner to check if backend tests can be executed.
"""
import subprocess
import sys
import os

def run_backend_tests():
    """Run backend integration tests."""
    print("=" * 60)
    print("Running Backend Integration Tests")
    print("=" * 60)
    
    os.chdir("backend")
    
    try:
        result = subprocess.run(
            ["uv", "run", "pytest", "tests/integration/", "-v"],
            capture_output=True,
            text=True,
            timeout=60
        )
        
        print(result.stdout)
        if result.stderr:
            print("STDERR:", result.stderr)
        
        return result.returncode == 0
    except subprocess.TimeoutExpired:
        print("ERROR: Tests timed out after 60 seconds")
        return False
    except Exception as e:
        print(f"ERROR: {e}")
        return False

def run_frontend_tests():
    """Run frontend integration tests."""
    print("\n" + "=" * 60)
    print("Running Frontend Integration Tests")
    print("=" * 60)
    
    os.chdir("../frontend")
    
    try:
        result = subprocess.run(
            ["npm", "test", "--", "--run"],
            capture_output=True,
            text=True,
            timeout=60
        )
        
        print(result.stdout)
        if result.stderr:
            print("STDERR:", result.stderr)
        
        return result.returncode == 0
    except subprocess.TimeoutExpired:
        print("ERROR: Tests timed out after 60 seconds")
        return False
    except Exception as e:
        print(f"ERROR: {e}")
        return False

if __name__ == "__main__":
    backend_passed = run_backend_tests()
    frontend_passed = run_frontend_tests()
    
    print("\n" + "=" * 60)
    print("TEST SUMMARY")
    print("=" * 60)
    print(f"Backend Tests: {'PASSED' if backend_passed else 'FAILED'}")
    print(f"Frontend Tests: {'PASSED' if frontend_passed else 'FAILED'}")
    
    sys.exit(0 if (backend_passed and frontend_passed) else 1)
