import type {ProjectBundle} from './project-bundle.ts';
// Deterministic source checks, not execution or functional acceptance.
export function sourcePreflight(project:ProjectBundle):string[]{
 const paths=new Set(project.files.map(f=>f.path)),issues:string[]=[];
 const python=project.files.filter(f=>f.path.endsWith('.py'));
 const external=new Set<string>();
 const known=new Set(['numpy','scipy','pandas','matplotlib','PySide6','PyQt6','vtk','sympy','sklearn','requests','flask','fastapi','torch','PIL']);
 for(const f of python)for(const match of f.content.matchAll(/^\s*(?:from|import)\s+([A-Za-z_][\w]*)/gm))if(known.has(match[1]))external.add(match[1]);
 if(external.size&&!['requirements.txt','pyproject.toml','Pipfile','environment.yml','setup.py','setup.cfg'].some(p=>paths.has(p)))issues.push('Python external imports without dependency manifest: '+[...external].join(', '));
 for(const f of project.files.filter(f=>/(^|\/)CMakeLists\.txt$/.test(f.path))){
  const dir=f.path.slice(0,f.path.length-'CMakeLists.txt'.length);
  for(const m of f.content.matchAll(/(?:^|\s)([\w./-]+\.(?:cpp|cxx|cc|c))(?=\s|\)|$)/gm)){
   if(!m[1].startsWith('/')&&!paths.has(dir+m[1]))issues.push(f.path+': literal source reference not found: '+m[1]+' (declare generation explicitly or correct path)');
  }
 }
 return [...new Set(issues)];
}
