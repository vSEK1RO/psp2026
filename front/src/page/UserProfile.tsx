import { Logout as LogoutIcon } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useNavigate } from "react-router";
import Centainer from "../component/Centainer";

export default function UserProfilePage() {
  const navigate = useNavigate()
  return <>
    <Centainer>
      <Button
        size='large'
        onClick={() => { navigate('/logout') }}
        endIcon={<LogoutIcon />}
      >
        logout
      </Button>
    </Centainer>
  </>
}
