import logging
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from typing import Dict, List, Set

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Robust Chat Server")

# Add CORS middleware to allow connections from different origins (like Vercel)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Specific Vercel URL is better, but "*" ensures connectivity
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ConnectionManager:
    def __init__(self):
        # Dictionary mapping group_id to a set of active WebSockets
        self.groups: Dict[str, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, group_id: str):
        await websocket.accept()
        if group_id not in self.groups:
            self.groups[group_id] = set()
        self.groups[group_id].add(websocket)
        logger.info(f"New connection to group: {group_id}. Total connections in group: {len(self.groups[group_id])}")

    def disconnect(self, websocket: WebSocket, group_id: str):
        if group_id in self.groups:
            self.groups[group_id].remove(websocket)
            if not self.groups[group_id]:
                del self.groups[group_id]
            logger.info(f"Connection removed from group: {group_id}")

    async def broadcast(self, message: dict, group_id: str):
        """Broadcasts a JSON message to all connections in a specific group."""
        if group_id in self.groups:
            disconnected = set()
            for connection in self.groups[group_id]:
                try:
                    await connection.send_json(message)
                except Exception as e:
                    logger.error(f"Error broadcasting to a client: {e}")
                    disconnected.add(connection)
            
            # Clean up any stale connections found during broadcast
            for conn in disconnected:
                self.disconnect(conn, group_id)

manager = ConnectionManager()

@app.get("/")
async def health_check():
    return {"status": "online", "groups_active": list(manager.groups.keys())}

@app.websocket("/ws/{group_id}/{username}")
async def websocket_endpoint(websocket: WebSocket, group_id: str, username: str):
    await manager.connect(websocket, group_id)
    
    # Notify group about the new user
    join_msg = {
        "type": "system",
        "sender": "System",
        "content": f"{username} joined the chat",
        "group": group_id
    }
    await manager.broadcast(join_msg, group_id)
    
    try:
        while True:
            # Receive message as JSON for better structure
            data = await websocket.receive_text()
            msg = {
                "type": "user",
                "sender": username,
                "content": data,
                "group": group_id
            }
            await manager.broadcast(msg, group_id)
    except WebSocketDisconnect:
        manager.disconnect(websocket, group_id)
        leave_msg = {
            "type": "system",
            "sender": "System",
            "content": f"{username} left the chat",
            "group": group_id
        }
        await manager.broadcast(leave_msg, group_id)
    except Exception as e:
        logger.error(f"Unexpected error in websocket for {username}: {e}")
        manager.disconnect(websocket, group_id)

if __name__ == "__main__":
    import uvicorn
    import os
    # Use environment variable for port to support Render deployment
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=True)