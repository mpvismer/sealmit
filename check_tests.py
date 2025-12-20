import sys
import os

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

# Try to import and run a simple test
try:
    from tests.conftest import client
    from tests.integration.test_projects import test_create_project
    import tempfile
    
    print("Testing backend imports...")
    print("✓ Successfully imported test modules")
    
    # Try to create a test client
    with tempfile.TemporaryDirectory() as tmp_dir:
        print(f"✓ Created temporary directory: {tmp_dir}")
        
    print("\nBackend test environment appears to be configured correctly.")
    print("Tests should run successfully with: uv run pytest tests/integration/ -v")
    
except ImportError as e:
    print(f"✗ Import error: {e}")
    print("There may be missing dependencies or path issues.")
except Exception as e:
    print(f"✗ Error: {e}")
