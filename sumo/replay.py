"""Run the shared controllers against a second traffic backend via TraCI."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
from xml.etree.ElementTree import Element, SubElement, ElementTree

import traci

ROOT = Path(__file__).resolve().parents[1]


def write(node, path):
    ElementTree(node).write(path, encoding="utf-8", xml_declaration=True)


def network(tmp, data):
    nodes, edges, links, routes = map(Element, ("nodes", "edges", "connections", "routes"))
    for i in range(9):
        SubElement(nodes, "node", id=str(i), x=str((i % 3)*96), y=str((2-i//3)*96),
                   type="traffic_light")
    SubElement(routes, "vType", id="car", length="4.5", minGap="1.5", maxSpeed="6",
               speedFactor="1", speedDev="0", sigma="0")
    for lane in data["lanes"]:
        i = lane["id"]
        axis, line = lane["axis"], lane["line"]
        before, after = f"b{i//2}a", f"b{i//2}b"
        if lane["sign"] == 1:
            for boundary, pos in [(before,-96), (after,288)]:
                x, y = (line*96,192-pos) if axis else (pos,192-line*96)
                SubElement(nodes, "node", id=boundary, x=str(x), y=str(y), type="dead_end")
        else:
            before, after = after, before
        path = [before] + list(map(str,lane["nodes"])) + [after]
        ids = [f"e{i}_{j}" for j in range(4)]
        for j, key in enumerate(ids):
            SubElement(edges,"edge",id=key,speed="6",numLanes="1",**{"from":path[j],"to":path[j+1]})
            if j:
                SubElement(links,"connection",**{"from":ids[j-1],"to":key,"fromLane":"0","toLane":"0"})
        SubElement(routes,"route",id=f"r{i}",edges=" ".join(ids))
    for a in data["events"]:
        SubElement(routes,"vehicle",id=("A" if a["ambulance"] else "V")+str(a["id"]),
                   type="car",route=f"r{a['lane']}",depart=str(a["t"]),departSpeed="max")
    for key, tree in zip(("nodes","edges","links","rides"),(nodes,edges,links,routes)):
        write(tree,tmp/f"{key}.xml")
    subprocess.run(["netconvert","-n","nodes.xml","-e","edges.xml","-x","links.xml",
                    "--no-turnarounds","-o","grid.net.xml"],cwd=tmp,check=True,stdout=subprocess.DEVNULL)


def lane_number(lane):
    return int(lane.split("_")[0][1:])


def observe(paths):
    result=[]
    for junction in paths:
        pressure=[0,0]
        priority=None
        for source, dest in sorted(junction,key=lambda pair:lane_number(pair[0])):
            axis=int(lane_number(source)>=6)
            incoming=traci.lane.getLastStepVehicleIDs(source)
            size=traci.lane.getLength(source)
            nearby=[v for v in incoming if size-traci.vehicle.getLanePosition(v)<=66]
            downstream=sum(traci.vehicle.getLanePosition(v)<42 for v in traci.lane.getLastStepVehicleIDs(dest))
            pressure[axis]+=max(0,len(nearby)-.5*downstream)
            if priority is None and any(v.startswith("A") for v in nearby):
                priority=axis
        result.append(dict(pressure=pressure,priority=priority))
    return result


def replay(tmp, seed, scenario, method):
    with subprocess.Popen(["node","sumo/bridge.js",str(seed),str(scenario),str(method)],
                          cwd=ROOT,text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE) as node:
        data=json.loads(node.stdout.readline())
        network(tmp,data)
        traci.start(["sumo","-n",str(tmp/"grid.net.xml"),"-r",str(tmp/"rides.xml"),
                     "--seed",str(seed),"--no-step-log","--time-to-teleport","-1","--no-warnings"])
        try:
            paths=[[group[0][:2] for group in traci.trafficlight.getControlledLinks(str(i))]
                   for i in range(9)]
            assert all(len(p)==4 for p in paths)
            departed=completed=delay=0
            for t in range(600):
                if t%8==0:
                    node.stdin.write(json.dumps(dict(t=t,sensors=observe(paths)))+"\n")
                    node.stdin.flush()
                    action=json.loads(node.stdout.readline())
                if t%8 in (0,4):
                    for i,connections in enumerate(paths):
                        a=action[i]
                        state="".join("G" if t%8>=a["clear"] and int(lane_number(src)>=6)==a["phase"]
                                      else "r" for src,_ in connections)
                        traci.trafficlight.setRedYellowGreenState(str(i),state)
                traci.simulationStep()
                departed+=traci.simulation.getDepartedNumber()
                completed+=traci.simulation.getArrivedNumber()
                delay+=len(traci.simulation.getPendingVehicles())
                delay+=sum(traci.edge.getLastStepHaltingNumber(f"e{i}_{j}") for i in range(12) for j in range(4))
            return dict(policy=["Fixed time","Queue pressure","Q-learning","Green wave"][method],
                        seed=seed, scenario=scenario, requested=len(data["events"]),
                        departed=departed,completed=completed,haltAndPendingSeconds=delay)
        finally:
            traci.close()
            node.stdin.close()


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--seed",type=int,default=42)
    parser.add_argument("--scenario",type=int,choices=range(4),default=1)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as d:
        rows=[replay(Path(d),args.seed,args.scenario,m) for m in range(4)]
    print(json.dumps(rows,indent=2))
