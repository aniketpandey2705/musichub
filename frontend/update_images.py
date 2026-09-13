import os
import re

directory = r"c:\Users\ANIKET PANDEY\OneDrive\Desktop\WD_projects\projectsong\frontend\src"

for root, _, files in os.walk(directory):
    for file in files:
        if file.endswith(('.tsx', '.ts')):
            path = os.path.join(root, file)
            with open(path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            new_content = content
            
            # Match <img src={...thumbnail_url} />
            new_content = re.sub(
                r'src=\{([^}]+thumbnail_url[^}]*)\}', 
                r'src={getProxyImageUrl(\1)}', 
                new_content
            )
            
            # Match backgroundImage: `url(${...thumbnail_url})`
            new_content = re.sub(
                r'backgroundImage:\s*`url\(\$\{([^}]+thumbnail_url[^}]*)\}\)`',
                r'backgroundImage: `url(${getProxyImageUrl(\1)})`',
                new_content
            )
            
            if new_content != content:
                if "import { getProxyImageUrl }" not in new_content:
                    import_statement = "import { getProxyImageUrl } from '@/utils/image'\n"
                    last_import_idx = new_content.rfind('import ')
                    if last_import_idx != -1:
                        end_of_line = new_content.find('\n', last_import_idx)
                        new_content = new_content[:end_of_line+1] + import_statement + new_content[end_of_line+1:]
                    else:
                        new_content = import_statement + new_content
                
                with open(path, 'w', encoding='utf-8') as f:
                    f.write(new_content)
                print(f"Updated {path}")
